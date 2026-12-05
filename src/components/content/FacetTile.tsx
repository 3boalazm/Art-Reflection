import Image from "next/image";

export function FacetTile({
  image,
  label,
  alt,
}: {
  image: string;
  label: string;
  alt: string;
}) {
  return (
    <div className="group">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-sunken transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-[1.02]">
        <Image
          src={`/images/facets/${image}`}
          alt={alt}
          fill
          sizes="(min-width: 960px) 16vw, (min-width: 560px) 32vw, 48vw"
          className="object-cover"
        />
      </div>
      <span className="relative mx-4 -mt-6 block rounded-full border border-line bg-surface px-2 py-2 text-center text-[0.85rem] font-bold shadow-tile">
        {label}
      </span>
    </div>
  );
}
