const KAABA = { lat: 21.4225, lon: 39.8262 };
const DEG = Math.PI / 180;

/**
 * Great-circle initial bearing from a place to the Kaaba, in degrees clockwise from true
 * north. This is the bearing of the shortest path over the globe, not a rhumb line, which
 * is what "face the Kaaba" means from anywhere the two differ.
 */
export function qiblaBearing(lat: number, lon: number) {
    const dLon = (KAABA.lon - lon) * DEG;
    const lat1 = lat * DEG;
    const lat2 = KAABA.lat * DEG;
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    const bearing = (Math.atan2(y, x) / DEG + 360) % 360;
    return bearing;
}

/** Distance to the Kaaba in kilometres, for the label under the dial. */
export function qiblaDistance(lat: number, lon: number) {
    const R = 6371;
    const dLat = (KAABA.lat - lat) * DEG;
    const dLon = (KAABA.lon - lon) * DEG;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * DEG) * Math.cos(KAABA.lat * DEG) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(a))));
}

export function compassLabel(bearing: number) {
    const names = ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'];
    return names[Math.round(bearing / 45) % 8];
}

/** The same angle written as -180..180: how far to turn, and which way. */
export function signedAngle(degrees: number) {
    return (((degrees % 360) + 540) % 360) - 180;
}
