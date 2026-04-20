// ============================================================
// WebSocket Broadcaster
// Manages all connected clients and broadcasts messages
// ============================================================

const WebSocket = require('ws');

class Broadcaster {
    constructor() {
        this.clients = new Map(); // clientId → ws
        this.counter = 0;
    }

    // Register new client
    add(ws) {
        const id = ++this.counter;
        this.clients.set(id, ws);
        console.log(`Client #${id} connected. Total: ${this.clients.size}`);

        ws.on('close', () => {
            this.clients.delete(id);
            console.log(`Client #${id} disconnected. Total: ${this.clients.size}`);
        });

        return id;
    }

    // Broadcast to all connected clients
    broadcast(type, data) {
        const message = JSON.stringify({ type, data, timestamp: Date.now() });
        let sent = 0;

        this.clients.forEach((client, id) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(message);
                sent++;
            } else {
                // Clean up dead connections
                this.clients.delete(id);
            }
        });

        return sent;
    }

    // Send to specific client
    sendTo(clientId, type, data) {
        const client = this.clients.get(clientId);
        if (client && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify({ type, data }));
        }
    }

    getCount() {
        return this.clients.size;
    }
}

// Singleton
module.exports = new Broadcaster();