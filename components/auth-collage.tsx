const ADS = [
  "008_claude-for-business.jpg",
  "013_attio.jpg",
  "021_voiceflow.jpg",
  "026_grammarly.jpg",
  "037_quartr.jpg",
  "053_clickup.jpg",
  "067_pleo.jpg",
  "069_productboard.jpg",
  "072_attio.jpg",
  "076_granola.jpg",
  "083_granola.jpg",
  "088_posthog.jpg",
  "091_lovable.jpg",
  "097_granola.jpg",
  "125_frontify.jpg",
  "132_tines.jpg",
  "156_clay.jpg",
  "164_ramp.jpg",
  "174_superside.jpg",
  "181_airwallex.jpg",
  "326_deel.jpg",
  "361_lovable.jpg",
  "536_tines.jpg",
  "566_attio.jpg",
  "668_intercom.jpg",
  "772_airops.jpg",
  "946_beehiiv.jpg",
];

const ROWS = 16;

function rowAds(row: number): string[] {
  const start = (row * 4) % ADS.length;
  const sequence = [...ADS.slice(start), ...ADS.slice(0, start)];
  return [...sequence, ...sequence];
}

/** Diagonal moving wall for the auth screens. The files are static, not library media. */
export function AuthCollage() {
  return (
    <div className="auth-wall" aria-hidden="true">
      <div className="auth-wall-rows">
        {Array.from({ length: ROWS }, (_, row) => (
          <div key={row} className={row % 2 === 0 ? "auth-wall-row" : "auth-wall-row reverse"}>
            {rowAds(row).map((file, index) => (
              <img key={`${row}-${index}`} src={`/auth-collage/${file}`} alt="" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
