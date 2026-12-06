import Image from "next/image";

export function InspirationTile({
  image,
  label,
  alt,
}: {
  image: string;
  label: string;
  alt: string;
}) {
  return (
    <figure className="m-0">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-sunken">
        <Image
          src={`/images/facets/${image}`}
          alt={alt}
          fill
          sizes="(min-width: 960px) 16vw, (min-width: 560px) 32vw, 48vw"
          className="object-cover"
        />
      </div>
      <figcaption className="relative mx-4 -mt-6 rounded-full border border-line bg-surface px-2 py-2 text-center text-[0.9rem] font-bold shadow-tile">
        {label}
      </figcaption>
    </figure>
  );
}
