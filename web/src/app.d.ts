// The app's own types for SvelteKit (https://svelte.dev/docs/kit/types#app.d.ts).
declare global {
  namespace App {
    /**
     * `page.state` — shallow-routing entries (pushState from $app/navigation),
     * so the Back gesture closes what they open (target-architecture §4).
     * The S37 drawer was the only one; the phone layout has none since S37b.
     */
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface PageState {}
  }
}

export {};
