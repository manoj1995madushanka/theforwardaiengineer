import { useItems } from '../api.js';

/** S6: while any affiliate link is published, every store page says so; Amazon's sentence when one goes to Amazon. */
export function StoreNotes() {
  const items = useItems().data ?? [];
  const affiliate = items.some((i) => i.isAffiliate);
  const amazon = items.some((i) => i.isAffiliate && i.isAmazon);
  if (!affiliate) return null;
  return (
    <div className="mt-10 space-y-1 border-t border-line pt-4 text-[15px] text-muted">
      <p>Links marked "affiliate" may earn me a commission, at no cost to you.</p>
      {amazon && <p>As an Amazon Associate I earn from qualifying purchases.</p>}
    </div>
  );
}
