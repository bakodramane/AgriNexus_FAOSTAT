// Change between two periods (M2-09; P-SH-21, R-CMP-04, R-STAT-05): a zero-centred map, its legend,
// a table with both values, the change, and the reason when there is none, and a CSV of the same rows.
// The rule follows the unit (core `changeRuleFor`); nothing is filled in for an area without a usable
// value in both periods.
import { useCallback, useId, useMemo, useState } from "react";
import {
  type BoundaryFeature,
  classify,
  type ExportLegendSwatch,
  imageFileName,
  type Observation,
  type Period,
  type Series,
  SERIES_METADATA_CSV_COLUMNS,
  seriesMetadataCells,
  toCsv,
  type ViewState,
} from "@/core";
import type { LoadedGeometry, LoadedRelease } from "@/data";
import { divergingColours, GeoMap, Legend, type MapCamera, type MapFill, PALETTES } from "@/geo";
import {
  compareNames,
  formatNumber,
  formatObservationValue,
  useLang,
} from "@/i18n";
import { buildSeriesCaptionLines } from "../captionMeta";
import { downloadText } from "../download";
import { DownloadMenu } from "../DownloadMenu";
import { TableEmpty, TableTools, useTableWindow } from "../TableTools";
import {
  type ChangeRow,
  changeClasses,
  changeGaps,
  changeRows,
  seriesChangeRule,
} from "./change";
import { exportFileName } from "./exports";
import { type AreaFilter, isAreaType } from "./model";
import { rangeLabels, type T } from "./text";
import { StateMessage } from "../StateMessage";

export interface ChangeSectionProps {
  release: LoadedRelease;
  series: Series;
  observations: Observation[];
  from: Period;
  to: Period;
  fromText: string;
  toText: string;
  geometry: LoadedGeometry | null;
  geometryError: string | null;
  scheme: "light" | "dark";
  /** Low-bandwidth mode: the simple map first. */
  lite: boolean;
  camera?: MapCamera;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: "push" | "replace") => void;
}

function changeUnitText(series: Series, lang: "en" | "fr", t: T): string {
  const rule = seriesChangeRule(series);
  return rule === "absolute"
    ? series.unit.label[lang]
    : t(`indicator.change.unit.${rule}`);
}

export function ChangeSection(props: ChangeSectionProps) {
  const {
    release,
    series,
    observations,
    from,
    to,
    fromText,
    toText,
    geometry,
    geometryError,
    scheme,
    lite,
    view,
    update,
  } = props;
  const { t, lang } = useLang();
  const id = useId();
  const [filter, setFilter] = useState<AreaFilter>("areas");
  const rule = seriesChangeRule(series);
  const cmp = compareNames(lang);
  const name = useCallback(
    (g: { label: { en: string; fr: string } }) => g.label[lang],
    [lang],
  );
  const areaRows = useMemo(
    () =>
      changeRows(
        observations,
        from.period_id,
        to.period_id,
        rule,
        "areas",
        release.geoById,
        cmp,
        name,
      ),
    [observations, from, to, rule, release, cmp, name],
  );
  const rows = useMemo(
    () =>
      filter === "areas"
        ? areaRows
        : changeRows(
            observations,
            from.period_id,
            to.period_id,
            rule,
            "aggregates",
            release.geoById,
            cmp,
            name,
          ),
    [filter, areaRows, observations, from, to, rule, release, cmp, name],
  );
  const nameOf = useCallback(
    (r: ChangeRow) => r.geography.label[lang],
    [lang],
  );
  const win = useTableWindow(rows, nameOf);
  const classes = useMemo(() => changeClasses(areaRows), [areaRows]);
  const colours = useMemo(
    () => divergingColours(classes.count, scheme),
    [classes, scheme],
  );
  const fills = useMemo(() => {
    const out = new Map<string, MapFill>();
    for (const r of areaRows) {
      if (!isAreaType(r.geography)) continue;
      out.set(
        r.geography.geo_id,
        r.value === null
          ? { kind: "reported" }
          : { kind: "class", index: classify(r.value, classes.breaks) },
      );
    }
    return out;
  }, [areaRows, classes]);
  const byGeo = useMemo(
    () => new Map(areaRows.map((r) => [r.geography.geo_id, r])),
    [areaRows],
  );
  const gaps = changeGaps(areaRows);
  const gapCount = Object.values(gaps).reduce((a, b) => a + (b ?? 0), 0);
  const unit = changeUnitText(series, lang, t);
  // A relative change is a percentage: one decimal, whatever the precision of the series itself.
  const digits = rule === "percent" ? 1 : series.display_precision;
  const fmt = (v: number | null) =>
    formatNumber(v, lang, { digits, signed: true });
  const reasonText = (r: ChangeRow) =>
    r.reason
      ? t(`indicator.change.reasons.${r.reason}`, {
          from: fromText,
          to: toText,
        })
      : "";

  const describe = useCallback(
    (f: BoundaryFeature): string => {
      const { geo_id: geoId, treatment, name: n } = f.properties;
      const geoName =
        (geoId ? release.geoById.get(geoId)?.label[lang] : undefined) ??
        n?.[lang] ??
        t("map.unnamed");
      if (treatment === "disputed_no_value")
        return t("map.tooltip.disputed", { name: geoName });
      const r = geoId ? byGeo.get(geoId) : undefined;
      if (!r) return t("map.tooltip.noData", { name: geoName });
      const value =
        r.value === null ? reasonText(r) : `${fmt(r.value)} ${unit}`;
      return t("map.tooltip.value", { name: geoName, value });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fmt and reasonText follow lang, t, and the periods
    [release, byGeo, lang, t, unit, fromText, toText, digits],
  );

  const heading = t("indicator.change.heading", {
    series: series.label[lang],
    from: fromText,
    to: toText,
  });
  const notes: string[] = [t("indicator.legend.diverging")];
  if (gapCount > 0)
    notes.push(
      t("indicator.legend.changeGaps", { n: formatNumber(gapCount, lang) }),
    );

  const csv = () =>
    toCsv(
      [
        "geo_id",
        "area",
        "start_period",
        "start_value",
        "start_status",
        "end_period",
        "end_value",
        "end_status",
        "change",
        "change_unit",
        "change_rule",
        "reason",
        "release_id",
        ...SERIES_METADATA_CSV_COLUMNS,
      ],
      rows.map((r) => [
        { text: r.geography.geo_id },
        { text: r.geography.label[lang] },
        { text: from.period_id },
        { text: r.start?.raw_value ?? null },
        { text: r.start?.status ?? null },
        { text: to.period_id },
        { text: r.end?.raw_value ?? null },
        { text: r.end?.status ?? null },
        { num: r.value },
        {
          text:
            rule === "absolute"
              ? series.unit.code
              : rule === "percent"
                ? "%"
                : "pp",
        },
        { text: rule },
        { text: r.reason },
        { text: release.manifest.release_id },
        ...seriesMetadataCells(series),
      ]),
    );

  const exportChange = async (format: 'svg' | 'png') => {
    if (!geometry) return;
                const { exportMapImage } = await import("../exportImage");
                const exportColours = divergingColours(classes.count, "light");
                const hasDisputed = geometry.collection.features.some(
                  (f) => f.properties.treatment === "disputed_no_value",
                );
                const swatches: ExportLegendSwatch[] = [
                  ...rangeLabels(classes, lang, t).map((lbl, idx) => ({
                    label: lbl,
                    colour: exportColours[idx] as string,
                  })),
                  { label: t("map.noData"), colour: PALETTES.light.noData },
                  ...(gapCount > 0 ? [{ label: t("map.reported"), hatch: "reported" as const }] : []),
                  ...(hasDisputed ? [{ label: t("map.disputed"), hatch: "disputed" as const }] : []),
                ];
                const captionLines = buildSeriesCaptionLines({
                  kind: "map",
                  release,
                  seriesList: [series],
                  title: heading,
                  unit,
                  periods: `${fromText} → ${toText}`,
                  observedSourceIds: new Set(observations.map((o) => o.source_release_id)),
                  geometry,
                  lang,
                  t,
                });
                await exportMapImage({
                  format,
                  fileName: imageFileName(
                    release.pointer.release_id,
                    release.manifest.synthetic,
                    `${series.series_id}_${from.period_id}_to_${to.period_id}_change`,
                    format,
                  ),
                  collection: geometry.collection,
                  fills,
                  colours: exportColours,
                  scheme: "light",
                  selected: view.geography,
                  title: heading,
                  subtitle: unit,
                  legend: { title: unit, swatches, notes },
                  captionLines,
                });
              };

  return (
    <>
      <section
        aria-labelledby={`${id}-map`}
        className="indicator__map"
        data-testid="change-section"
      >
        <h2 id={`${id}-map`}>{heading}</h2>
        <p className="indicator__note" data-testid="change-rule">
          {t(`indicator.change.rule.${rule}`, {
            unit: series.unit.label[lang],
          })}
        </p>
        {geometryError && (
          <StateMessage kind="error" role="status">{t(`data.errors.${geometryError as "invalid"}`)}</StateMessage>
        )}
        {geometry && (
          <>
            <GeoMap
              collection={geometry.collection}
              fills={fills}
              colours={colours}
              scheme={scheme}
              startSimple={lite}
              projection={view.projection}
              onProjectionChange={(projection) => update({ projection }, 'replace')}
              {...(props.camera ? { camera: props.camera } : {})}
              selected={view.geography}
              onSelect={(geoId) => update({ geography: geoId })}
              describe={describe}
              label={t("indicator.change.mapLabel", {
                series: series.label[lang],
                from: fromText,
                to: toText,
              })}
            />
            <Legend
              title={unit}
              classes={rangeLabels(classes, lang, t).map((l, i) => ({
                label: l,
                colour: colours[i] as string,
              }))}
              scheme={scheme}
              noData={t("map.noData")}
              reported={gapCount > 0 ? t("map.reported") : null}
              notes={notes}
            />
            <DownloadMenu
              testId="download-menu"
              label={t('indicator.downloadMenu')}
              items={[
                {
                  id: 'change-csv',
                  testId: 'download-change',
                  label: t('indicator.change.download'),
                  onClick: () => downloadText(exportFileName(release, series, `change-${from.period_id}-${to.period_id}`, 'csv'), csv(), 'text/csv;charset=utf-8'),
                },
                { id: 'map-svg', testId: 'export-change-map-svg', label: t('exportImage.mapSvg'), onClick: () => exportChange('svg') },
                { id: 'map-png', testId: 'export-change-map-png', label: t('exportImage.mapPng'), onClick: () => exportChange('png') },
              ]}
            />
          </>
        )}
      </section>
      <section aria-labelledby={`${id}-table`} className="indicator__table">
        <h2 id={`${id}-table`}>{t("indicator.tableHeading")}</h2>
        <fieldset className="indicator__filter">
          <legend>{t("indicator.filterLabel")}</legend>
          {(["areas", "aggregates"] as const).map((f) => (
            <label key={f}>
              <input
                type="radio"
                name={`${id}-filter`}
                value={f}
                checked={filter === f}
                onChange={() => setFilter(f)}
              />{" "}
              {t(`indicator.filter.${f}`)}
            </label>
          ))}
        </fieldset>
        {rows.length > 0 && (
          <TableTools win={win} controls={`${id}-scroll`} />
        )}
        {rows.length === 0 ? (
          <p>{t("indicator.noRows")}</p>
        ) : win.matched.length === 0 ? (
          <TableEmpty query={win.query} />
        ) : (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-labelledby={`${id}-caption`}
            id={`${id}-scroll`}
          >
            <table data-testid="change-table">
              <caption id={`${id}-caption`}>
                {t("indicator.change.tableCaption", {
                  series: series.label[lang],
                  from: fromText,
                  to: toText,
                  unit,
                })}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t("indicator.columns.area")}</th>
                  <th scope="col" className="num">
                    {t("indicator.change.columns.start", { period: fromText })}
                  </th>
                  <th scope="col" className="num">
                    {t("indicator.change.columns.end", { period: toText })}
                  </th>
                  <th scope="col" className="num">
                    {t("indicator.change.columns.change", { unit })}
                  </th>
                  <th scope="col">{t("indicator.change.columns.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {win.visible.map((r) => (
                  <tr key={r.geography.geo_id} data-geo={r.geography.geo_id}>
                    <th scope="row">
                      <button
                        type="button"
                        className="link-button"
                        onClick={() =>
                          update({ geography: r.geography.geo_id })
                        }
                        aria-label={t("indicator.selectArea", {
                          name: r.geography.label[lang],
                        })}
                      >
                        {r.geography.label[lang]}
                      </button>
                    </th>
                    <td className="num">
                      {r.start
                        ? formatObservationValue(r.start, lang, "", { digits })
                        : "–"}
                    </td>
                    <td className="num">
                      {r.end
                        ? formatObservationValue(r.end, lang, "", { digits })
                        : "–"}
                    </td>
                    <td className="num">
                      {r.value === null ? "–" : fmt(r.value)}
                    </td>
                    <td>{reasonText(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
