<script lang="ts">
  /**
   * The route map (hub block 3): an inline SVG drawn from the airstrips' own
   * latitude and longitude, airstrips as small labelled dots and routes as
   * thin lines. No country outlines are drawn, so nothing on it is invented.
   * Airstrips that serve the same destination (the Serengeti's) are grouped.
   *
   * Labels are placed so they never cover each other, and the drawing grows
   * to fit them, so nothing is clipped at any size.
   *
   * Each dot links to its airstrip card; with JavaScript, tapping it filters
   * the route finder instead (`select`), without changing the address.
   */
  import { createEventDispatcher } from 'svelte';
  import {
    airstripLabel,
    labelWidth,
    placeLabels,
    projectAirstrips,
    type FlightAirstrip,
    type FlightRouteSummary,
    type MapBox
  } from '$lib/flights';

  export let airstrips: FlightAirstrip[] = [];
  export let routes: FlightRouteSummary[] = [];
  /** The airstrip currently filtering the finder. */
  export let selected = '';

  const dispatch = createEventDispatcher<{ select: string }>();

  // Label sizes are measured at the larger (phone) size, so the desktop size fits too.
  const LABEL = 24;
  const GROUP = 22;
  const WIDTH = 640;

  $: map = projectAirstrips(airstrips, { width: WIDTH, pad: 56 });
  $: byId = new Map(map.points.map((p) => [p.id, p]));
  // One line per pair of airstrips, whichever way it is flown.
  $: lines = (() => {
    const seen = new Set<string>();
    const out: { key: string; x1: number; y1: number; x2: number; y2: number; touches: string[] }[] = [];
    for (const r of routes) {
      const a = r.from && byId.get(r.from.id);
      const b = r.to && byId.get(r.to.id);
      if (!a || !b) continue;
      const key = [a.id, b.id].sort().join(':');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, x1: a.x, y1: a.y, x2: b.x, y2: b.y, touches: [a.id, b.id] });
    }
    return out;
  })();
  // Two or more airstrips serving one destination share a soft outline.
  $: groups = (() => {
    const byDest = new Map<string, typeof map.points>();
    for (const p of map.points) {
      if (!p.destination) continue;
      byDest.set(p.destination.id, [...(byDest.get(p.destination.id) ?? []), p]);
    }
    return [...byDest.values()]
      .filter((pts) => pts.length > 1)
      .map((pts) => {
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 34;
        const ry = (Math.max(...ys) - Math.min(...ys)) / 2 + 30;
        const name = pts[0].destination!.name;
        const w = labelWidth(name, GROUP);
        const ly = cy - ry - 10;
        const box: MapBox = { x1: cx - w / 2, y1: ly - GROUP * 0.8, x2: cx + w / 2, y2: ly + GROUP * 0.25 };
        return { id: pts[0].destination!.id, name, cx, cy, rx, ry, ly, box };
      });
  })();
  $: labels = placeLabels(
    map.points.map((p) => ({ x: p.x, y: p.y, text: p.code ? `${p.name} ${p.code}` : p.name })),
    { width: map.width, height: map.height, fontSize: LABEL, obstacles: groups.map((g) => g.box) }
  );
  // The drawing grows to hold every label and outline.
  $: view = (() => {
    const boxes: MapBox[] = [
      { x1: 0, y1: 0, x2: map.width, y2: map.height },
      ...labels.map((l) => l.box),
      ...groups.flatMap((g) => [g.box, { x1: g.cx - g.rx, y1: g.cy - g.ry, x2: g.cx + g.rx, y2: g.cy + g.ry }])
    ];
    const m = 16;
    const x = Math.floor(Math.min(...boxes.map((b) => b.x1)) - m);
    const y = Math.floor(Math.min(...boxes.map((b) => b.y1)) - m);
    const w = Math.ceil(Math.max(...boxes.map((b) => b.x2)) + m) - x;
    const h = Math.ceil(Math.max(...boxes.map((b) => b.y2)) + m) - y;
    return { x, y, w, h };
  })();

  const pick = (event: MouseEvent, id: string) => {
    event.preventDefault();
    dispatch('select', selected === id ? '' : id);
  };
</script>

{#if map.points.length >= 2}
  <figure class="flight-map">
    <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-labelledby="flight-map-title flight-map-desc">
      <title id="flight-map-title">Safari flight routes between {map.points.length} airstrips</title>
      <desc id="flight-map-desc">
        {map.points.map((p) => airstripLabel(p)).join(', ')}. Positions are drawn to scale from each airstrip's latitude and longitude.
      </desc>
      <rect x={view.x} y={view.y} width={view.w} height={view.h} class="land" />
      {#each groups as g (g.id)}
        <ellipse cx={g.cx} cy={g.cy} rx={g.rx} ry={g.ry} class="group" />
        <text x={g.cx} y={g.ly} text-anchor="middle" class="group-label">{g.name}</text>
      {/each}
      {#each lines as l (l.key)}
        <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} class:on={selected && l.touches.includes(selected)} class:off={selected && !l.touches.includes(selected)} />
      {/each}
      {#each map.points as p, i (p.id)}
        <a href={`#airstrip-${p.slug}`} on:click={(e) => pick(e, p.id)} aria-label={`${airstripLabel(p)}: show its routes`}>
          <circle cx={p.x} cy={p.y} r="20" class="hit" />
          <circle cx={p.x} cy={p.y} r={selected === p.id ? 9 : 7} class="dot" class:picked={selected === p.id} />
          <text x={labels[i].x} y={labels[i].y} text-anchor={labels[i].anchor} class="label">
            {p.name}{#if p.code}<tspan class="code" dx="7">{p.code}</tspan>{/if}
          </text>
        </a>
      {/each}
    </svg>
    <figcaption>
      Tap an airstrip to see its routes in the table below. <a href="#airstrips">Show all airstrips →</a>
    </figcaption>
  </figure>
{/if}

<style>
  .flight-map svg { display: block; width: 100%; height: auto; }
  .land { fill: #efe8da; }
  .group { fill: rgb(var(--c-forest) / 0.06); stroke: rgb(var(--c-forest) / 0.25); stroke-dasharray: 4 5; }
  .group-label { font-size: 18px; font-style: italic; fill: rgb(var(--c-forest) / 0.85); font-family: var(--font-serif, Georgia, serif); }
  line { stroke: rgb(var(--c-ink) / 0.35); stroke-width: 1.4; transition: stroke 0.2s, opacity 0.2s; }
  line.on { stroke: rgb(var(--c-forest)); stroke-width: 2.2; }
  line.off { opacity: 0.25; }
  .hit { fill: transparent; }
  .dot { fill: rgb(var(--c-deep-green)); stroke: #fff; stroke-width: 2.5; transition: r 0.15s; }
  .dot.picked { fill: rgb(var(--c-emnel-gold)); }
  .label { font-size: 19px; font-weight: 600; fill: rgb(var(--c-heading)); paint-order: stroke; stroke: #efe8da; stroke-width: 5px; stroke-linejoin: round; }
  .code { font-weight: 400; fill: rgb(var(--c-ink) / 0.6); }
  a:focus-visible .dot { stroke: rgb(var(--c-emnel-gold)); stroke-width: 4; }
  a:hover .dot { fill: rgb(var(--c-forest)); }
  figcaption { margin-top: 10px; font-size: 13px; color: rgb(var(--c-ink) / 0.65); }
  figcaption a { margin-left: 6px; font-weight: 600; color: rgb(var(--c-forest)); white-space: nowrap; }
  figcaption a:hover { color: rgb(var(--c-heading)); }
  @media (max-width: 640px) {
    .label { font-size: 24px; }
    .group-label { font-size: 22px; }
  }
</style>
