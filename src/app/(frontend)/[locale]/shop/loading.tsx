import { getTranslations } from "next-intl/server";

/**
 * The listing's wait: a quiet grid where the works will be, with the status read aloud.
 *
 * Deliberately not at the `[locale]` level. A loading boundary starts the
 * response before the page runs, so a page that then calls `notFound()`
 * (an unknown work or collection) could only answer 200. Only pages that
 * can never 404 get one.
 */
export default async function Loading() {
  const t = await getTranslations("common");

  return (
    <section className="shell py-16 md:py-24" aria-busy="true">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <div aria-hidden="true" className="motion-fade">
        <div className="h-12 w-2/3 max-w-xl bg-surface-sunken" />
        <div className="mt-5 h-5 w-1/2 max-w-md bg-surface-sunken" />
        <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item}>
              <div className="aspect-[4/5] bg-tile" />
              <div className="mt-4 h-5 w-3/4 bg-surface-sunken" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
