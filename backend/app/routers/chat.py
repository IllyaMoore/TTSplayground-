import logging
import json
from typing import Dict, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.services.translation import TranslationService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatRoom:
    """A chat room for two participants with different languages."""

    def __init__(self, room_id: str):
        self.room_id = room_id
        self.participants: Dict[str, WebSocket] = {}  # lang -> websocket
        self.translation_service = TranslationService()

    async def connect(self, websocket: WebSocket, lang: str):
        """Connect a participant to the room."""
        await websocket.accept()
        self.participants[lang] = websocket
        logger.info(f"Participant ({lang}) joined room {self.room_id}")

    def disconnect(self, lang: str):
        """Disconnect a participant from the room."""
        if lang in self.participants:
            del self.participants[lang]
            logger.info(f"Participant ({lang}) left room {self.room_id}")

    async def broadcast_message(self, sender_lang: str, message: str):
        """Broadcast a message to all participants with translation."""
        # Determine target language
        target_lang = "en" if sender_lang == "uk" else "uk"

        # Translate the message
        try:
            translated = await self.translation_service.translate(
                message, sender_lang, target_lang
            )
        except Exception as e:
            logger.error(f"Translation error: {e}")
            translated = message  # Fallback to original

        # Send original to sender
        if sender_lang in self.participants:
            await self.participants[sender_lang].send_json({
                "type": "message",
                "sender": sender_lang,
                "original": message,
                "translated": None,
                "lang": sender_lang,
            })

        # Send translated to other participant
        if target_lang in self.participants:
            await self.participants[target_lang].send_json({
                "type": "message",
                "sender": sender_lang,
                "original": message,
                "translated": translated,
                "lang": target_lang,
            })

    async def notify_join(self, lang: str):
        """Notify other participants that someone joined."""
        for participant_lang, ws in self.participants.items():
            if participant_lang != lang:
                await ws.send_json({
                    "type": "user_joined",
                    "lang": lang,
                })

    async def notify_leave(self, lang: str):
        """Notify other participants that someone left."""
        for participant_lang, ws in self.participants.items():
            await ws.send_json({
                "type": "user_left",
                "lang": lang,
            })


class ConnectionManager:
    """Manage WebSocket connections and chat rooms."""

    def __init__(self):
        self.rooms: Dict[str, ChatRoom] = {}

    def get_or_create_room(self, room_id: str) -> ChatRoom:
        """Get an existing room or create a new one."""
        if room_id not in self.rooms:
            self.rooms[room_id] = ChatRoom(room_id)
        return self.rooms[room_id]

    def remove_room(self, room_id: str):
        """Remove an empty room."""
        if room_id in self.rooms and len(self.rooms[room_id].participants) == 0:
            del self.rooms[room_id]
            logger.info(f"Room {room_id} removed")


manager = ConnectionManager()


@router.websocket("/ws/{room_id}/{lang}")
async def websocket_endpoint(websocket: WebSocket, room_id: str, lang: str):
    """
    WebSocket endpoint for live chat.

    Args:
        room_id: Unique identifier for the chat room
        lang: Language of the participant ('uk' or 'en')
    """
    if lang not in ("uk", "en"):
        await websocket.close(code=4000, reason="Invalid language")
        return

    room = manager.get_or_create_room(room_id)

    # Check if language slot is already taken
    if lang in room.participants:
        await websocket.close(code=4001, reason=f"Language {lang} already taken in this room")
        return

    await room.connect(websocket, lang)
    await room.notify_join(lang)

    try:
        while True:
            data = await websocket.receive_text()
            try:
                message_data = json.loads(data)
                if message_data.get("type") == "message":
                    await room.broadcast_message(lang, message_data.get("content", ""))
            except json.JSONDecodeError:
                # Treat as plain text message
                await room.broadcast_message(lang, data)
    except WebSocketDisconnect:
        room.disconnect(lang)
        await room.notify_leave(lang)
        manager.remove_room(room_id)


@router.get("/rooms")
async def list_rooms():
    """List active chat rooms (for debugging)."""
    return {
        "rooms": [
            {
                "id": room_id,
                "participants": list(room.participants.keys()),
            }
            for room_id, room in manager.rooms.items()
        ]
    }
