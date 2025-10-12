import { io, Socket } from 'socket.io-client';
import { createSignal } from 'solid-js';
const SOCKET_SERVER_URL = 'https://cooka-778073021229.asia-northeast3.run.app'
// const SOCKET_SERVER_URL = import.meta.env.SOCKET_SERVER_URL || 'http://localhost:3000';

interface SocketServiceState {
  socket: Socket | null;
  connected: boolean;
  roomId: string | null;
  playerId: string | null;
  peers: string[];
  peerConnections: Record<string, RTCPeerConnection>;
  dataChannels: Record<string, RTCDataChannel>;
}

// Configuration for WebRTC
const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

class SocketService {
  private static instance: SocketService;

  // State
  private state: SocketServiceState = {
    socket: null,
    connected: false,
    roomId: null,
    playerId: null,
    peers: [],
    peerConnections: {},
    dataChannels: {},
  };

  // Callbacks
  private onConnectionCallbacks: Array<(connected: boolean) => void> = [];
  private onRoomJoinedCallbacks: Array<(roomId: string, players: string[]) => void> = [];
  private onNewPlayerCallbacks: Array<(playerId: string) => void> = [];
  private onPlayerLeftCallbacks: Array<(playerId: string) => void> = [];
  private onDataChannelMessageCallbacks: Array<(senderId: string, data: any) => void> = [];

  private constructor() {
    // Private constructor to enforce singleton pattern
  }

  public static getInstance(): SocketService {
    if (!SocketService.instance) {
      SocketService.instance = new SocketService();
    }
    return SocketService.instance;
  }

  // Connect to the WebSocket server
  connect() {
    if (this.state.socket) {
      console.log('Socket already connected');
      return;
    }

    console.log('Connecting to socket server...', SOCKET_SERVER_URL);

    this.state.socket = io(SOCKET_SERVER_URL);

    this.state.socket.on('connect', () => {
      console.log('Connected to socket server');
      this.state.connected = true;
      this.state.playerId = this.state.socket?.id || null;
      this.notifyConnectionChange(true);
    });

    this.state.socket.on('disconnect', () => {
      console.log('Disconnected from socket server');
      this.state.connected = false;
      this.notifyConnectionChange(false);
      this.cleanup();
    });

    // Handle room join
    this.state.socket.on('roomJoined', ({ roomId, players }) => {
      console.log(`Joined room ${roomId} with players:`, players);
      this.state.roomId = roomId;
      this.state.peers = players;
      
      // Notify listeners
      this.onRoomJoinedCallbacks.forEach(callback => callback(roomId, players));

      // Initialize WebRTC connections with existing players
      players.forEach((playerId: string) => {
        this.initializePeerConnection(playerId);
        this.createOffer(playerId);
      });
    });

    // Handle new player joining
    this.state.socket.on('newPlayerJoined', ({ playerId }) => {
      console.log(`New player joined: ${playerId}`);
      if (!this.state.peers.includes(playerId)) {
        this.state.peers.push(playerId);
      }
      
      // Notify listeners
      this.onNewPlayerCallbacks.forEach(callback => callback(playerId));

      // Note: We don't initialize a connection here as the new player
      // will create an offer to us since they are joining the existing room
    });

    // Handle player leaving
    this.state.socket.on('playerLeft', (playerId) => {
      console.log(`Player left: ${playerId}`);
      this.state.peers = this.state.peers.filter(id => id !== playerId);
      
      // Clean up the peer connection and data channel
      this.cleanupPeerConnection(playerId);
      
      // Notify listeners
      this.onPlayerLeftCallbacks.forEach(callback => callback(playerId));
    });

    // Handle WebRTC signaling: Offer
    this.state.socket.on('offer', ({ senderId, offer }) => {
      console.log(`Received offer from ${senderId}`);
      this.handleOffer(senderId, offer);
    });

    // Handle WebRTC signaling: Answer
    this.state.socket.on('answer', ({ senderId, answer }) => {
      console.log(`Received answer from ${senderId}`);
      this.handleAnswer(senderId, answer);
    });

    // Handle WebRTC signaling: ICE Candidate
    this.state.socket.on('iceCandidate', ({ senderId, candidate }) => {
      this.handleIceCandidate(senderId, candidate);
    });
  }

  // Disconnect from WebSocket server
  disconnect() {
    if (this.state.socket) {
      this.state.socket.disconnect();
      this.state.socket = null;
      this.cleanup();
    }
  }

  createRoom() {
    if (!this.state.socket || !this.state.connected) {
      console.error('Socket not connected');
      return;
    }
    console.log('Joining game room...');
    this.state.socket.emit('joinRoom');
  }

  joinRoom(roomId: string) {
    if (!this.state.socket || !this.state.connected) {
      console.error('Socket not connected');
      return;
    }
    console.log('Joining game room...', roomId);
    console.log("ROOMID", roomId);
    this.state.socket.emit('joinRoom', roomId);
  }

  // Initialize WebRTC peer connection
  private initializePeerConnection(peerId: string) {
    // Create a new RTCPeerConnection
    const peerConnection = new RTCPeerConnection(rtcConfig);
    this.state.peerConnections[peerId] = peerConnection;

    // Set up data channel
    const dataChannel = peerConnection.createDataChannel(`dataChannel-${peerId}`, {
      ordered: true,
    });
    
    this.setupDataChannel(peerId, dataChannel);

    // Listen for ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.state.socket?.emit('iceCandidate', {
          targetId: peerId,
          candidate: event.candidate,
        });
      }
    };

    // Handle receiving a data channel
    peerConnection.ondatachannel = (event) => {
      console.log(`Received data channel from ${peerId}`);
      this.setupDataChannel(peerId, event.channel);
    };

    return peerConnection;
  }

  // Set up a data channel
  private setupDataChannel(peerId: string, dataChannel: RTCDataChannel) {
    this.state.dataChannels[peerId] = dataChannel;

    dataChannel.onopen = () => {
      console.log(`Data channel with ${peerId} opened`);
    };

    dataChannel.onclose = () => {
      console.log(`Data channel with ${peerId} closed`);
    };

    dataChannel.onmessage = (event) => {
      console.log(`Received message from ${peerId}:`, event.data);
      try {
        const data = JSON.parse(event.data);
        // Notify listeners
        this.onDataChannelMessageCallbacks.forEach(callback => callback(peerId, data));
      } catch (error) {
        console.error('Error parsing data channel message:', error);
      }
    };
  }

  // Create and send WebRTC offer
  private async createOffer(peerId: string) {
    try {
      const peerConnection = this.state.peerConnections[peerId] || 
        this.initializePeerConnection(peerId);
      
      // Create offer
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);

      // Send offer via signaling server
      this.state.socket?.emit('offer', {
        targetId: peerId,
        offer: peerConnection.localDescription,
      });
    } catch (error) {
      console.error('Error creating offer:', error);
    }
  }

  // Handle incoming WebRTC offer
  private async handleOffer(peerId: string, offer: RTCSessionDescriptionInit) {
    try {
      const peerConnection = this.state.peerConnections[peerId] || 
        this.initializePeerConnection(peerId);
      
      // Set remote description
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));

      // Create answer
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      // Send answer via signaling server
      this.state.socket?.emit('answer', {
        targetId: peerId,
        answer: peerConnection.localDescription,
      });
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }

  // Handle incoming WebRTC answer
  private async handleAnswer(peerId: string, answer: RTCSessionDescriptionInit) {
    try {
      const peerConnection = this.state.peerConnections[peerId];
      if (peerConnection) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
      }
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }

  // Handle incoming ICE candidate
  private async handleIceCandidate(peerId: string, candidate: RTCIceCandidateInit) {
    try {
      const peerConnection = this.state.peerConnections[peerId];
      if (peerConnection) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      }
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }

  // Send message to peer via data channel
  sendMessage(peerId: string, data: any) {
    const dataChannel = this.state.dataChannels[peerId];
    if (dataChannel && dataChannel.readyState === 'open') {
      dataChannel.send(JSON.stringify(data));
      return true;
    }
    return false;
  }

  // Broadcast message to all peers
  broadcastMessage(data: any) {
    let success = false;
    this.state.peers.forEach(peerId => {
      if (this.sendMessage(peerId, data)) {
        success = true;
      }
    });
    return success;
  }

  // Clean up WebRTC peer connection and data channel for a specific peer
  private cleanupPeerConnection(peerId: string) {
    // Close data channel
    const dataChannel = this.state.dataChannels[peerId];
    if (dataChannel) {
      dataChannel.close();
      delete this.state.dataChannels[peerId];
    }

    // Close peer connection
    const peerConnection = this.state.peerConnections[peerId];
    if (peerConnection) {
      peerConnection.close();
      delete this.state.peerConnections[peerId];
    }
  }

  // Full cleanup of all connections
  private cleanup() {
    Object.keys(this.state.peerConnections).forEach(peerId => {
      this.cleanupPeerConnection(peerId);
    });

    this.state.roomId = null;
    this.state.peers = [];
  }

  // Register event listeners
  onConnection(callback: (connected: boolean) => void) {
    this.onConnectionCallbacks.push(callback);
    // If already connected, immediately call the callback
    if (this.state.connected) {
      callback(true);
    }
    
    // Return unsubscribe function
    return () => {
      this.onConnectionCallbacks = this.onConnectionCallbacks.filter(cb => cb !== callback);
    };
  }

  onRoomJoined(callback: (roomId: string, players: string[]) => void) {
    this.onRoomJoinedCallbacks.push(callback);
    return () => {
      this.onRoomJoinedCallbacks = this.onRoomJoinedCallbacks.filter(cb => cb !== callback);
    };
  }

  onNewPlayer(callback: (playerId: string) => void) {
    this.onNewPlayerCallbacks.push(callback);
    return () => {
      this.onNewPlayerCallbacks = this.onNewPlayerCallbacks.filter(cb => cb !== callback);
    };
  }

  onPlayerLeft(callback: (playerId: string) => void) {
    this.onPlayerLeftCallbacks.push(callback);
    return () => {
      this.onPlayerLeftCallbacks = this.onPlayerLeftCallbacks.filter(cb => cb !== callback);
    };
  }

  onDataChannelMessage(callback: (senderId: string, data: any) => void) {
    this.onDataChannelMessageCallbacks.push(callback);
    return () => {
      this.onDataChannelMessageCallbacks = this.onDataChannelMessageCallbacks.filter(
        cb => cb !== callback
      );
    };
  }

  // Notify connection change
  private notifyConnectionChange(connected: boolean) {
    this.onConnectionCallbacks.forEach(callback => callback(connected));
  }

  // Get current state
  getState() {
    return {
      connected: this.state.connected,
      roomId: this.state.roomId,
      playerId: this.state.playerId,
      peers: [...this.state.peers],
      hasActiveDataChannels: Object.values(this.state.dataChannels).some(
        channel => channel.readyState === 'open'
      ),
    };
  }
}

// Create a reactive socket hook for Solid components
export function useSocketService() {
  const socketService = SocketService.getInstance();
  const [connected, setConnected] = createSignal(socketService.getState().connected);
  const [roomId, setRoomId] = createSignal<string | null>(socketService.getState().roomId);
  const [playerId, setPlayerId] = createSignal<string | null>(socketService.getState().playerId);
  const [peers, setPeers] = createSignal<string[]>(socketService.getState().peers);

  // Set up event listeners
  socketService.onConnection((isConnected) => {
    setConnected(isConnected);
    if (isConnected) {
      setPlayerId(socketService.getState().playerId);
    } else {
      setRoomId(null);
      setPeers([]);
    }
  });

  socketService.onRoomJoined((id, peerList) => {
    setRoomId(id);
    setPeers(peerList);
  });

  socketService.onNewPlayer(() => {
    setPeers(socketService.getState().peers);
  });

  socketService.onPlayerLeft(() => {
    setPeers(socketService.getState().peers);
  });

  return {
    connect: () => socketService.connect(),
    disconnect: () => socketService.disconnect(),
    createRoom: () => socketService.createRoom(),
    joinRoom: (roomId: string) => socketService.joinRoom(roomId),
    sendMessage: (peerId: string, data: any) => socketService.sendMessage(peerId, data),
    broadcastMessage: (data: any) => socketService.broadcastMessage(data),
    onDataChannelMessage: (callback: (senderId: string, data: any) => void) => 
      socketService.onDataChannelMessage(callback),
    connected,
    roomId,
    playerId,
    peers,
  };
}

export default SocketService;
