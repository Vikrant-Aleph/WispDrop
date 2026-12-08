// Client-side NAT behaviour heuristic. It is intentionally conservative: only two
// server-reflexive candidates from two different STUN URLs with two different mapped
// endpoints count as "nat4-like". Chrome may redact the local base and may de-duplicate
// identical mappings, so a single mapping (or a single URL) stays "unknown" rather than
// being reported as cone NAT. This is not RFC 5780 NAT discovery.
class NatType {

    static fromStats(stats) {
        const entries = [];
        if (!stats || typeof stats.forEach !== 'function') return entries;
        stats.forEach(report => {
            if (!report || report.type !== 'local-candidate') return;
            entries.push({
                type: report.candidateType,
                url: report.url,
                address: report.address,
                port: report.port,
            });
        });
        return entries;
    }

    static evaluate(entries) {
        const srflx = entries.filter(entry => entry && entry.type === 'srflx');
        if (!srflx.length) {
            return entries.some(entry => entry && entry.type === 'host') ? 'stun-blocked' : 'unknown';
        }

        const urls = new Set(srflx.map(entry => entry.url).filter(Boolean));
        const mappings = new Set(srflx
            .filter(entry => entry.address && entry.port)
            .map(entry => `${entry.address}:${entry.port}`));

        return urls.size >= 2 && mappings.size >= 2 ? 'nat4-like' : 'unknown';
    }

    static publish(type) {
        if (!['nat4-like', 'stun-blocked', 'unknown'].includes(type)) type = 'unknown';
        if (NatType.current === type) return;
        NatType.current = type;
        if (typeof Events !== 'undefined') Events.fire('nat-type', {type: type});
    }
}
NatType.current = 'unknown';
