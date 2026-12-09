const ADS = [
  "156_clay.jpg",
  "076_granola.jpg",
  "566_attio.jpg",
  "132_tines.jpg",
  "008_claude-for-business.jpg",
  "164_ramp.jpg",
  "091_lovable.jpg",
  "326_deel.jpg",
  "668_intercom.jpg",
];

/** Nine static creatives for the auth screens. They are not library media. */
export function AuthCollage() {
  return (
    <div className="grid h-full grid-cols-3 grid-rows-3 gap-3 rounded-[20px] bg-[#f2f2f2] p-6">
      {ADS.map((file) => (
        <img
          key={file}
          src={`/auth-collage/${file}`}
          alt=""
          className="aspect-square w-full rounded-[10px] object-contain shadow-[0_0_0_1px_#0000000d,0_1px_3px_#0a0a0a0d]"
        />
      ))}
    </div>
  );
}
