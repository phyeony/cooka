import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { generateRandomString } from '../utils/index';

@WebSocketGateway({
  cors: {
    origin: '*', // Allow connections from any client origin (for development)
    
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  },
})
export class SignalingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // Stores room-to-socket mappings for game rooms (e.g., Map<roomId, Set<socketId>>)
  private rooms = new Map<string, Set<string>>();

  handleConnection(client: Socket, ...args: any[]) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
    
    // Simple logic to remove client from any room they were in
    this.rooms.forEach((socketIds, roomId) => {
      if (socketIds.has(client.id)) {
        socketIds.delete(client.id);
        // Notify others in the room that a player has left
        client.to(roomId).emit('playerLeft', client.id);
        if (socketIds.size === 0) {
          this.rooms.delete(roomId); // Clean up empty rooms
        }
      }
    });
  }

 
  /**
   * Client joins a specific game room (e.g., 'game-123')
   */
  @SubscribeMessage('joinRoom')
  handleJoinRoom(client: Socket, roomId: string): void {
    // const roomId = generateRandomString(10);
    // client.join(roomId);
    console.log("ROOMID", roomId);
    if (!roomId) {
      console.log("Creating room");
      // create a room
      roomId = generateRandomString(10);  
    } else {
      console.log("Joining existing room:", roomId);
    }
    client.join(roomId);
    let room = this.rooms.get(roomId);
    if (!room) {
      room = new Set<string>();
      this.rooms.set(roomId, room);
    }
    room.add(client.id);

    const otherPlayers = Array.from(room).filter(id => id !== client.id);
    
    // 1. Notify the connecting client of other players in the room
    client.emit('roomJoined', { roomId, players: otherPlayers });
    
    // 2. Notify existing players in the room that a new player has joined
    client.to(roomId).emit('newPlayerJoined', { playerId: client.id });

    console.log(`Client ${client.id} joined room ${roomId}. Total players: ${room.size}`);
  }

  /**
   * Step 1: A client (offerer) sends their WebRTC Offer to the intended peer.
   * The server relays the message to the target peer's socket ID.
   *
   * @param payload { targetId: string, offer: RTCSessionDescriptionInit }
   */
  @SubscribeMessage('offer')
  handleOffer(client: Socket, payload: { targetId: string, offer: any }): void {
    // Relay the offer to the target client ID
    this.server.to(payload.targetId).emit('offer', {
      senderId: client.id,
      offer: payload.offer,
    });
    console.log(`Relaying offer from ${client.id} to ${payload.targetId}`);
  }

  /**
   * Step 2: The receiving client (answerer) sends their WebRTC Answer back.
   * The server relays the answer to the original offerer.
   *
   * @param payload { targetId: string, answer: RTCSessionDescriptionInit }
   */
  @SubscribeMessage('answer')
  handleAnswer(client: Socket, payload: { targetId: string, answer: any }): void {
    // Relay the answer to the target client ID (the original offerer)
    this.server.to(payload.targetId).emit('answer', {
      senderId: client.id,
      answer: payload.answer,
    });
    console.log(`Relaying answer from ${client.id} to ${payload.targetId}`);
  }

  /**
   * Step 3: Both clients exchange ICE Candidates.
   * The server relays each candidate to the intended peer.
   *
   * @param payload { targetId: string, candidate: RTCIceCandidate }
   */
  @SubscribeMessage('iceCandidate')
  handleIceCandidate(client: Socket, payload: { targetId: string, candidate: any }): void {
    // Relay the ICE candidate to the target client ID
    this.server.to(payload.targetId).emit('iceCandidate', {
      senderId: client.id,
      candidate: payload.candidate,
    });
    // ICE candidates are often numerous, so only log for debugging
    // console.log(`Relaying ICE candidate from ${client.id} to ${payload.targetId}`);
  }
}