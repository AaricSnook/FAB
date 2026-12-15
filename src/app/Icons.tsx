/* Eyebrow icons: thin line drawings on a 24-unit grid, in the same hand as the Together globe. */

const P: Record<string, string> = {
  distance: '<path d="M6.6 17.3c2.6-1 2.3-5.6 5.6-6.1s2.9-3.8 5-4.4"/><circle cx="5" cy="18.4" r="1.9"/><circle cx="19" cy="6.2" r="1.9"/>',
  time: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.6M10 3h4M12 3v3M18.2 7.3l1.4-1.4"/>',
  elevation: '<path d="M2.5 19.5 9 8.5l4 6.2 2.6-3.7 5.9 8.5Z"/><path d="m7.4 11.2 1.6 1.3 1.5-1.2"/>',
  activities: '<path d="M2.5 12.5h4.2l2.4-6 4.6 12 2.5-6h5.3"/>',
  together: '<circle cx="9" cy="8" r="3"/><circle cx="16.8" cy="9.2" r="2.4"/><path d="M3.5 19.5c.5-3.6 2.9-5.6 5.5-5.6s5 2 5.5 5.6M15.3 13.8c2.7-.4 4.8 1.3 5.3 4.9"/>',
  climbing: '<path d="M2.5 20 9.6 8.2l3.6 5.6 2.6-3.6 5.7 9.8Z"/><path d="M9.6 8.2V3.4l3.6 1.5-3.6 1.6"/>',
  medal: '<circle cx="12" cy="15.3" r="5.2"/><path d="m8.2 3 3.8 7 3.8-7M12 13v4.6M10.6 14l1.4-1"/>',
  hourglass: '<path d="M6.5 3h11M6.5 21h11M8 3v2.4c0 3 4 4.4 4 6.6s-4 3.6-4 6.6V21M16 3v2.4c0 3-4 4.4-4 6.6s4 3.6 4 6.6V21"/>',
};

export type IconName = keyof typeof P;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="eyebrow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: P[name] }} />
  );
}
