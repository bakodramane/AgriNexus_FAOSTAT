// Map view in viewBox units (zoom and pan), as the ported label placement (./labels.ts) reads it. Ported in
// part from Food Trade Navigator src/viewport.ts at bc39137d9772739cc694b82c419ea639b6d44710 (Apache-2.0;
// NOTICE lists the port): the `View` type, `centre`, and `initialView`, unchanged but for formatting. FTN's
// pointer and wheel navigation is not ported: both AgriNexus renderers have their own (MapLibre's camera,
// and the simple map's fixed frame).

export type View = { zoom: number; pan: [number, number] };
/** Point the zoom transform is anchored on (the projection centre used by the map). */
export const centre: [number, number] = [450, 230];
export const initialView = (): View => ({ zoom: 1, pan: [0, 0] });
