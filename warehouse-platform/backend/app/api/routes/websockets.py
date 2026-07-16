from datetime import datetime
from typing import Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.core.security import decode_token
from app.db.session import SessionLocal
from app.models.models import User

router = APIRouter(tags=["WebSockets"])

class ConnectionManager:
    def __init__(self):
        self.inventory: Set[WebSocket] = set()
        self.alerts: Set[WebSocket] = set()
        self.transfers: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket, channel: str):
        await ws.accept()
        getattr(self, channel).add(ws)

    def disconnect(self, ws: WebSocket, channel: str):
        getattr(self, channel).discard(ws)

    async def broadcast(self, channel: str, data: dict):
        connections = getattr(self, channel, set())
        dead = set()
        for ws in connections:
            try: await ws.send_json(data)
            except Exception: dead.add(ws)
        for ws in dead: connections.discard(ws)

manager = ConnectionManager()

async def authenticate_ws(token: str):
    payload = decode_token(token)
    if not payload: return None
    db = SessionLocal()
    try:
        return db.query(User).filter(User.id == int(payload.get("sub"))).first()
    finally:
        db.close()

@router.websocket("/ws/inventory")
async def ws_inventory(websocket: WebSocket, token: str = Query(...)):
    user = await authenticate_ws(token)
    if not user: await websocket.close(code=4001); return
    await manager.connect(websocket, "inventory")
    try:
        await websocket.send_json({"event": "connected", "channel": "inventory", "timestamp": datetime.utcnow().isoformat()})
        while True: await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, "inventory")

@router.websocket("/ws/alerts")
async def ws_alerts(websocket: WebSocket, token: str = Query(...)):
    user = await authenticate_ws(token)
    if not user: await websocket.close(code=4001); return
    await manager.connect(websocket, "alerts")
    try:
        await websocket.send_json({"event": "connected", "channel": "alerts", "timestamp": datetime.utcnow().isoformat()})
        while True: await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, "alerts")

@router.websocket("/ws/transfers")
async def ws_transfers(websocket: WebSocket, token: str = Query(...)):
    user = await authenticate_ws(token)
    if not user: await websocket.close(code=4001); return
    await manager.connect(websocket, "transfers")
    try:
        await websocket.send_json({"event": "connected", "channel": "transfers", "timestamp": datetime.utcnow().isoformat()})
        while True: await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, "transfers")
