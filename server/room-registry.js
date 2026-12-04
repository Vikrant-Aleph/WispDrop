// Rooms are separated by type and stored in Maps so user-supplied identifiers
// cannot reach inherited properties or another room type's keyspace.
export default class RoomRegistry {

    constructor() {
        this._rooms = new Map(); // roomType -> Map<roomId, Map<peerId, peer>>
    }

    _type(roomType, create = false) {
        let rooms = this._rooms.get(roomType);
        if (!rooms && create) {
            rooms = new Map();
            this._rooms.set(roomType, rooms);
        }
        return rooms;
    }

    get(roomType, roomId) {
        if (typeof roomType !== "string" || typeof roomId !== "string" || roomId === "") return undefined;
        return this._type(roomType)?.get(roomId);
    }

    getPeer(roomType, roomId, peerId) {
        return this.get(roomType, roomId)?.get(peerId);
    }

    isMember(roomType, roomId, peer) {
        return !!peer && typeof peer.id === "string" && this.getPeer(roomType, roomId, peer.id) === peer;
    }

    add(roomType, roomId, peer) {
        if (typeof roomType !== "string" || typeof roomId !== "string" || roomId === "" ||
            !peer || typeof peer.id !== "string") {
            return false;
        }

        const rooms = this._type(roomType, true);
        let room = rooms.get(roomId);
        if (!room) {
            room = new Map();
            rooms.set(roomId, room);
        }
        room.set(peer.id, peer);
        return true;
    }

    delete(roomType, roomId, peerId) {
        const room = this.get(roomType, roomId);
        if (!room) return false;

        const deleted = room.delete(peerId);
        if (room.size === 0) this.deleteRoom(roomType, roomId);
        return deleted;
    }

    deleteRoom(roomType, roomId) {
        const rooms = this._type(roomType);
        if (!rooms) return false;

        const deleted = rooms.delete(roomId);
        if (rooms.size === 0) this._rooms.delete(roomType);
        return deleted;
    }
}