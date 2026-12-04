import {isIP} from "net";

function normalizeAddress(value) {
    if (typeof value !== "string") return "";
    let address = value.trim();
    if (address.startsWith("[") && address.endsWith("]")) {
        address = address.slice(1, -1);
    }

    // Normalize IPv4-mapped IPv6 (dotted or hexadecimal, compressed or
    // expanded) to dotted IPv4. Stripping every "::ffff:" prefix would turn
    // other valid IPv6 text into an invalid address.
    if (isIP(address) === 6) {
        const groups = expandIpv6(address);
        if (groups && groups[0] === "0000" && groups[1] === "0000" &&
            groups[2] === "0000" && groups[3] === "0000" &&
            groups[4] === "0000" && groups[5] === "ffff") {
            const high = parseInt(groups[6], 16);
            const low = parseInt(groups[7], 16);
            address = `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
        }
    }
    return address;
}

function forwardedFor(header) {
    return Array.isArray(header) ? header.join(",") : header;
}

// Expand a validated IPv6 address into eight 16-bit groups. Embedded IPv4 is
// converted to the last two groups; the caller has already checked isIP().
function expandIpv6(address) {
    let value = address;
    const lastColon = value.lastIndexOf(":");
    const tail = value.slice(lastColon + 1);
    if (tail.includes(".")) {
        const octets = tail.split(".").map(Number);
        if (octets.length !== 4 || octets.some(octet => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
            return null;
        }
        value = value.slice(0, lastColon + 1) +
            ((octets[0] << 8) | octets[1]).toString(16) + ":" +
            ((octets[2] << 8) | octets[3]).toString(16);
    }

    const parts = value.split("::");
    if (parts.length > 2) return null;
    const left = parts[0] ? parts[0].split(":") : [];
    const right = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
    if (parts.length === 1 && left.length !== 8) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 0) return null;
    const groups = [...left, ...Array(missing).fill("0"), ...right];
    if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/i.test(group))) return null;
    return groups.map(group => group.toLowerCase().padStart(4, "0"));
}

// Resolve the client address used for room grouping and rate limiting.
// Forwarded headers are only read when the deployment declares trusted proxies.
export function getClientIp(request, trustProxy = 0) {
    const socketAddress = normalizeAddress(
        request?.socket?.remoteAddress ?? request?.connection?.remoteAddress
    );

    if (!Number.isInteger(trustProxy) || trustProxy < 1) return socketAddress;

    const header = forwardedFor(request?.headers?.["x-forwarded-for"]);
    if (typeof header !== "string" || !header.trim()) return socketAddress;

    // A trusted proxy appends the address it saw. Take the hop it wrote, not
    // client-controlled values further to the left.
    const addresses = header.split(",").map(normalizeAddress);
    if (addresses.length < trustProxy) return socketAddress;

    const candidate = addresses[addresses.length - trustProxy];
    return isIP(candidate) ? candidate : socketAddress;
}

// Rate-limit keys aggregate IPv6 sources to their /64 so rotating the host
// part cannot bypass a per-source budget. Discovery still uses the full address.
export function getRateLimitKey(address) {
    const normalized = normalizeAddress(address);
    if (isIP(normalized) !== 6) return normalized;

    const groups = expandIpv6(normalized);
    if (!groups) return normalized;
    return groups.slice(0, 4).join(":") + "::/64";
}