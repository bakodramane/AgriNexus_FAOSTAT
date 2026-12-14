// Story Presets 2, 3, and 4 (M5-05; BUILD_BRIEF 6.3, R-STORY 2, 3, 4; R-STAT-01, R-STAT-03,
// R-STAT-04, D-111, D-112, D-117, D-125).
// - Preset 2: Climate and production (D-117 calendar yield year N paired with Dec–Nov temperature
//   year met-N over common reporting years, plus M5-03 cross-country scatter correlation with
//   n >= 10, ecological-inference, selection, and non-causal caveats).
// - Preset 3: Diet affordability and markets (food CPI, food price inflation, healthy-diet PPP cost,
//   unaffordability, and food supply — each in its own unit with zero unit conversion).
// - Preset 4: Resource use and production (land, experimental MODIS land cover, irrigation, water
//   stress, yield, and farm-gate vs agrifood-system emissions kept strictly separate via
//   `compareSeries`, with flag F forecasts excluded and documented per D-111 / owner action 4).
import type { Geography, Observation, Period, Series } from '../contracts';
import { buildScatter, matchScatterPeriods } from '../statistics/scatter';
import { hasNumber, numericOrNull } from '../values';
import {
  buildDerivedFact,
  buildSeriesFact,
  buildSeriesStatement,
  climateComparisonBlockedStatement,
  isFlagFForecast,
} from './engine';
import type {
  StoryCatalogueContext,
  StoryLoadState,
  StoryNote,
  StoryResult,
  StorySeriesSlot,
  StoryStatement,
} from './types';

const CORR_UNIT: Series['unit'] = { code: 'r', label: { en: 'correlation (−1 to 1)', fr: 'corrélation (−1 à 1)' }, multiplier: 1 };

export interface Preset2Input {
  ctx: StoryCatalogueContext;
  geography: Geography;
  yieldSeries: Series | null;
  yieldLoadState: StoryLoadState;
  yieldObservations: readonly Observation[];
  temperatureSeries: Series | null;
  temperatureLoadState: StoryLoadState;
  temperatureObservations: readonly Observation[];
}

/** Preset 2 (R-STORY 2): Climate and production (D-117 pairing + M5-03 scatter engine). */
export function buildClimateProductionStory(input: Preset2Input): StoryResult {
  const {
    ctx,
    geography,
    yieldSeries,
    yieldLoadState,
    yieldObservations,
    temperatureSeries,
    temperatureLoadState,
    temperatureObservations,
  } = input;
  const statements: StoryStatement[] = [];

  if (!yieldSeries || !temperatureSeries) {
    statements.push({
      id: 'climate-production-unavailable',
      templateKey: 'stories.statements.seriesNotInRelease',
      kind: 'unavailable',
      params: {
        area: geography.label,
        seriesLabel: !yieldSeries
          ? { en: 'Crop yield', fr: 'Rendement des cultures' }
          : { en: 'Temperature change on land', fr: 'Variation de température sur les terres' },
      },
      facts: [],
      link: null,
      hypothetical: false,
    });
  } else if (yieldLoadState !== 'ready' || temperatureLoadState !== 'ready') {
    const failed = yieldLoadState === 'error' || temperatureLoadState === 'error';
    const state: StoryLoadState = failed ? 'error' : 'held';
    if (yieldLoadState !== 'ready') {
      statements.push(
        buildSeriesStatement({
          id: 'yield-load-state',
          factId: 'yield_load',
          slot: { series: yieldSeries, loadState: yieldLoadState, observation: null, period: null, source: null },
          geography,
          fallbackSeriesId: yieldSeries.series_id,
          fallbackLabel: yieldSeries.label,
          link: { module: 'agriculture', geography: geography.geo_id, indicator: yieldSeries.series_id, labelKey: 'stories.links.openAgriculture' },
        }),
      );
    }
    if (temperatureLoadState !== 'ready') {
      statements.push(
        buildSeriesStatement({
          id: 'temperature-load-state',
          factId: 'temperature_load',
          slot: { series: temperatureSeries, loadState: state, observation: null, period: null, source: null },
          geography,
          fallbackSeriesId: temperatureSeries.series_id,
          fallbackLabel: temperatureSeries.label,
          link: { module: 'climate', geography: geography.geo_id, indicator: temperatureSeries.series_id, labelKey: 'stories.links.openClimate' },
        }),
      );
    }
  } else {
    const blocked = climateComparisonBlockedStatement('climate-pair-blocked', yieldSeries, temperatureSeries, geography);
    if (blocked) {
      statements.push(blocked);
    } else {
      const cleanYield = yieldObservations.filter((o) => !isFlagFForecast(o));
      const cleanTemp = temperatureObservations.filter((o) => !isFlagFForecast(o));
      const matchedOutcome = matchScatterPeriods(
        yieldSeries,
        temperatureSeries,
        cleanYield,
        cleanTemp,
        ctx.periodById,
        'yield_temperature',
      );
      const matched = matchedOutcome.ok ? matchedOutcome.pairs : [];

      const yByPeriod = new Map<string, Observation>();
      for (const o of cleanYield) {
        if (o.geo_id === geography.geo_id && o.status !== 'censored' && hasNumber(o) && numericOrNull(o) !== null) {
          yByPeriod.set(o.period_id, o);
        }
      }
      const tByPeriod = new Map<string, Observation>();
      for (const o of cleanTemp) {
        if (o.geo_id === geography.geo_id && o.status !== 'censored' && hasNumber(o) && numericOrNull(o) !== null) {
          tByPeriod.set(o.period_id, o);
        }
      }

      const commonPairs = matched
        .map((m) => ({ match: m, y: yByPeriod.get(m.xPeriod.period_id), t: tByPeriod.get(m.yPeriod.period_id) }))
        .filter((p): p is { match: (typeof matched)[number]; y: Observation; t: Observation } => Boolean(p.y && p.t));

      const latestCommon = commonPairs.at(-1);
      const firstCommon = commonPairs[0];

      if (!latestCommon || !firstCommon) {
        statements.push({
          id: 'climate-yield-no-overlap',
          templateKey: 'stories.statements.climateYieldNoOverlap',
          kind: 'observation',
          params: {
            area: geography.label,
            seriesLabel: yieldSeries.label,
            secondSeriesLabel: temperatureSeries.label,
          },
          facts: [],
          link: {
            module: 'compare',
            geography: geography.geo_id,
            indicator: yieldSeries.series_id,
            preset: 'yield-temperature',
            labelKey: 'stories.links.openClimatePreset',
          },
          hypothetical: false,
        });
      } else {
        const yPeriod: Period | null = ctx.periodById.get(latestCommon.y.period_id) ?? null;
        const tPeriod: Period | null = ctx.periodById.get(latestCommon.t.period_id) ?? null;
        const yFact = buildSeriesFact({
          factId: 'yield_latest_common',
          slot: {
            series: yieldSeries,
            loadState: 'ready',
            observation: latestCommon.y,
            period: yPeriod,
            source: ctx.sourceById.get(latestCommon.y.source_release_id) ?? null,
          },
          geography,
          fallbackSeriesId: yieldSeries.series_id,
          fallbackLabel: yieldSeries.label,
        });
        const tFact = buildSeriesFact({
          factId: 'temperature_latest_common',
          slot: {
            series: temperatureSeries,
            loadState: 'ready',
            observation: latestCommon.t,
            period: tPeriod,
            source: ctx.sourceById.get(latestCommon.t.source_release_id) ?? null,
          },
          geography,
          fallbackSeriesId: temperatureSeries.series_id,
          fallbackLabel: temperatureSeries.label,
        });
        statements.push({
          id: 'climate-yield-paired',
          templateKey: 'stories.statements.climateYieldPairedLatest',
          kind: 'comparison',
          params: {
            area: geography.label,
            seriesLabel: yieldSeries.label,
            secondSeriesLabel: temperatureSeries.label,
            factId: yFact.factId,
            secondFactId: tFact.factId,
            periodId: latestCommon.y.period_id,
            secondPeriodId: latestCommon.t.period_id,
            commonYears: commonPairs.length,
            firstYear: firstCommon.match.id,
            lastYear: latestCommon.match.id,
          },
          facts: [yFact, tFact],
          link: {
            module: 'compare',
            geography: geography.geo_id,
            indicator: yieldSeries.series_id,
            preset: 'yield-temperature',
            labelKey: 'stories.links.openClimatePreset',
          },
          hypothetical: false,
        });
      }

      // Cross-country correlation from the M5-03 scatter engine (strict n >= 10, D-117 opt-in).
      const targetPeriodId = latestCommon?.match.id ?? matched.at(-1)?.id ?? null;
      const scatter = buildScatter({
        xSeries: yieldSeries,
        ySeries: temperatureSeries,
        xObservations: cleanYield,
        yObservations: cleanTemp,
        geographies: ctx.geoById,
        periods: ctx.periodById,
        periodId: targetPeriodId,
        alignment: 'yield_temperature',
      });

      const scatterLink = {
        module: 'compare' as const,
        geography: geography.geo_id,
        period: targetPeriodId,
        scatter: { x: yieldSeries.series_id, y: temperatureSeries.series_id, alignment: 'yield_temperature' as const },
        labelKey: 'stories.links.openScatter',
      };

      if (scatter.kind === 'blocked') {
        statements.push({
          id: 'climate-scatter-blocked',
          templateKey: 'stories.statements.climateBlocked',
          kind: 'notice',
          params: {
            area: geography.label,
            seriesLabel: yieldSeries.label,
            secondSeriesLabel: temperatureSeries.label,
            blockReason: scatter.reason,
          },
          facts: [],
          link: scatterLink,
          hypothetical: false,
        });
      } else if (scatter.kind === 'period_rejected') {
        statements.push({
          id: 'climate-scatter-period-rejected',
          templateKey: 'stories.statements.periodRejected',
          kind: 'notice',
          params: {
            area: geography.label,
            seriesLabel: yieldSeries.label,
            secondSeriesLabel: temperatureSeries.label,
            withheldReason: scatter.reason,
          },
          facts: [],
          link: scatterLink,
          hypothetical: false,
        });
      } else if (scatter.kind === 'ready') {
        const xPid = scatter.period.xPeriod.period_id;
        const yPid = scatter.period.yPeriod.period_id;
        const src = ctx.sourceById.get(cleanYield[0]?.source_release_id ?? '') ?? null;
        if (scatter.stats.withheldReason === null && scatter.stats.pearson !== null && scatter.stats.spearman !== null) {
          statements.push({
            id: 'climate-scatter-correlation',
            templateKey: 'stories.statements.climateScatterReady',
            kind: 'correlation',
            params: {
              seriesLabel: yieldSeries.label,
              secondSeriesLabel: temperatureSeries.label,
              periodId: xPid,
              secondPeriodId: yPid,
              n: scatter.stats.n,
              excludedCount: scatter.excluded.length,
              pearson: scatter.stats.pearson,
              spearman: scatter.stats.spearman,
              factId: 'scatter_pearson',
              secondFactId: 'scatter_spearman',
            },
            facts: [
              buildDerivedFact({
                factId: 'scatter_pearson',
                seriesId: `derived.pearson.${yieldSeries.series_id}.${temperatureSeries.series_id}`,
                seriesLabel: { en: 'Cross-country Pearson r', fr: 'Corrélation r de Pearson entre pays' },
                geography,
                periodId: xPid,
                period: scatter.period.xPeriod,
                numericValue: scatter.stats.pearson,
                unit: CORR_UNIT,
                displayPrecision: 3,
                methodId: 'pearson_correlation',
                formula: `Pearson r across n=${scatter.stats.n} matched countries (D-117 pairing ${xPid} vs ${yPid})`,
                inputs: [yieldSeries.series_id, temperatureSeries.series_id],
                denominator: 'none',
                source: src,
              }),
              buildDerivedFact({
                factId: 'scatter_spearman',
                seriesId: `derived.spearman.${yieldSeries.series_id}.${temperatureSeries.series_id}`,
                seriesLabel: { en: 'Cross-country Spearman ρ', fr: 'Corrélation ρ de Spearman entre pays' },
                geography,
                periodId: xPid,
                period: scatter.period.xPeriod,
                numericValue: scatter.stats.spearman,
                unit: CORR_UNIT,
                displayPrecision: 3,
                methodId: 'spearman_correlation',
                formula: `Spearman rho across n=${scatter.stats.n} matched countries (D-117 pairing ${xPid} vs ${yPid})`,
                inputs: [yieldSeries.series_id, temperatureSeries.series_id],
                denominator: 'none',
                source: src,
              }),
            ],
            link: scatterLink,
            hypothetical: false,
          });
        } else {
          statements.push({
            id: 'climate-scatter-withheld',
            templateKey: 'stories.statements.climateScatterWithheld',
            kind: 'correlation',
            params: {
              seriesLabel: yieldSeries.label,
              secondSeriesLabel: temperatureSeries.label,
              periodId: xPid,
              secondPeriodId: yPid,
              n: scatter.stats.n,
              excludedCount: scatter.excluded.length,
              withheldReason: scatter.stats.withheldReason ?? 'too_few_pairs',
            },
            facts: [],
            link: scatterLink,
            hypothetical: false,
          });
        }
      }
    }
  }

  const notes: StoryNote[] = [
    { id: 'd117-pairing', key: 'stories.notes.d117CalendarRule' },
    { id: 'ecological', key: 'stories.notes.ecologicalCaveat' },
    { id: 'selection', key: 'stories.notes.selectionCaveat' },
    { id: 'non-causal', key: 'stories.notes.nonCausal' },
  ];

  return {
    presetId: 'climate-production',
    geoId: geography.geo_id,
    geoLabel: geography.label,
    commodity: yieldSeries?.item.code ?? null,
    commodityLabel: yieldSeries?.item.label ?? null,
    partnerGeoId: null,
    reductionPct: null,
    bilateralAvailable: false,
    statements,
    notes,
  };
}

export interface Preset3Input {
  ctx: StoryCatalogueContext;
  geography: Geography;
  foodCpi: StorySeriesSlot;
  foodInflation: StorySeriesSlot;
  healthyDietCost: StorySeriesSlot;
  dietUnaffordability: StorySeriesSlot;
  foodSupply: StorySeriesSlot;
}

/** Preset 3 (R-STORY 3): Diet affordability and markets (distinct units, never converted). */
export function buildDietAffordabilityMarketsStory(input: Preset3Input): StoryResult {
  const { geography } = input;
  const statements: StoryStatement[] = [];

  const cpiId = input.foodCpi.series?.series_id ?? 'derived.annual_mean_of_months.cp.23013.6125';
  statements.push(
    buildSeriesStatement({
      id: 'food-cpi',
      factId: 'food_cpi',
      slot: input.foodCpi,
      geography,
      fallbackSeriesId: cpiId,
      fallbackLabel: { en: 'Food consumer price index', fr: 'Indice des prix à la consommation alimentaire' },
      link: {
        module: 'food-security',
        geography: geography.geo_id,
        indicator: cpiId,
        period: input.foodCpi.observation?.period_id ?? null,
        labelKey: 'stories.links.openFoodSecurity',
      },
    }),
  );

  const infId = input.foodInflation.series?.series_id ?? 'faostat.cp.23014.6121';
  statements.push(
    buildSeriesStatement({
      id: 'food-inflation',
      factId: 'food_inflation',
      slot: input.foodInflation,
      geography,
      fallbackSeriesId: infId,
      fallbackLabel: { en: 'Food price inflation', fr: 'Inflation des prix alimentaires' },
      link: {
        module: 'food-security',
        geography: geography.geo_id,
        indicator: infId,
        period: input.foodInflation.observation?.period_id ?? null,
        labelKey: 'stories.links.openFoodSecurity',
      },
    }),
  );

  const costId = input.healthyDietCost.series?.series_id ?? 'faostat.cahd.70040.6226';
  statements.push(
    buildSeriesStatement({
      id: 'healthy-diet-cost',
      factId: 'healthy_diet_cost',
      slot: input.healthyDietCost,
      geography,
      fallbackSeriesId: costId,
      fallbackLabel: { en: 'Cost of a healthy diet (PPP)', fr: 'Coût d’une alimentation saine (PPA)' },
      link: {
        module: 'food-security',
        geography: geography.geo_id,
        indicator: costId,
        period: input.healthyDietCost.observation?.period_id ?? null,
        labelKey: 'stories.links.openFoodSecurity',
      },
    }),
  );

  const unaffId = input.dietUnaffordability.series?.series_id ?? 'faostat.cahd.7005.6121';
  statements.push(
    buildSeriesStatement({
      id: 'diet-unaffordability',
      factId: 'diet_unaffordability',
      slot: input.dietUnaffordability,
      geography,
      fallbackSeriesId: unaffId,
      fallbackLabel: {
        en: 'Share unable to afford a healthy diet',
        fr: 'Part de la population ne pouvant s’offrir une alimentation saine',
      },
      denominator: 'total_population',
      link: {
        module: 'food-security',
        geography: geography.geo_id,
        indicator: unaffId,
        period: input.dietUnaffordability.observation?.period_id ?? null,
        labelKey: 'stories.links.openFoodSecurity',
      },
    }),
  );

  const supplyId = input.foodSupply.series?.series_id ?? 'faostat.fs.22000.6128';
  statements.push(
    buildSeriesStatement({
      id: 'food-supply',
      factId: 'food_supply',
      slot: input.foodSupply,
      geography,
      fallbackSeriesId: supplyId,
      fallbackLabel: { en: 'Dietary energy supply', fr: 'Disponibilités énergétiques alimentaires' },
      link: {
        module: 'food-security',
        geography: geography.geo_id,
        indicator: supplyId,
        period: input.foodSupply.observation?.period_id ?? null,
        labelKey: 'stories.links.openFoodSecurity',
      },
    }),
  );

  const notes: StoryNote[] = [
    { id: 'distinct-units', key: 'stories.notes.distinctUnitsNoConversion' },
    { id: 'native-periods', key: 'stories.notes.nativePeriods' },
    { id: 'non-causal', key: 'stories.notes.nonCausal' },
  ];

  return {
    presetId: 'diet-affordability-markets',
    geoId: geography.geo_id,
    geoLabel: geography.label,
    commodity: null,
    commodityLabel: null,
    partnerGeoId: null,
    reductionPct: null,
    bilateralAvailable: false,
    statements,
    notes,
  };
}

export interface Preset4Input {
  ctx: StoryCatalogueContext;
  geography: Geography;
  land: StorySeriesSlot;
  experimentalLandCover?: StorySeriesSlot;
  irrigation: StorySeriesSlot;
  waterStress: StorySeriesSlot;
  cropYield: StorySeriesSlot;
  farmGateEmissions: StorySeriesSlot;
  agrifoodEmissions: StorySeriesSlot;
}

/** Preset 4 (R-STORY 4): Resource use and production (separate emissions scopes, flag F excluded per D-111). */
export function buildResourceUseProductionStory(input: Preset4Input): StoryResult {
  const { geography } = input;
  const statements: StoryStatement[] = [];

  const landId = input.land.series?.series_id ?? 'faostat.rl.6610.5110';
  statements.push(
    buildSeriesStatement({
      id: 'land',
      factId: 'land_area',
      slot: input.land,
      geography,
      fallbackSeriesId: landId,
      fallbackLabel: { en: 'Agricultural land', fr: 'Terres agricoles' },
      link: {
        module: 'climate',
        geography: geography.geo_id,
        indicator: landId,
        period: input.land.observation?.period_id ?? null,
        labelKey: 'stories.links.openClimate',
      },
    }),
  );

  if (input.experimentalLandCover?.series) {
    const lcId = input.experimentalLandCover.series.series_id;
    statements.push(
      buildSeriesStatement({
        id: 'land-cover-experimental',
        factId: 'land_cover_experimental',
        slot: input.experimentalLandCover,
        geography,
        fallbackSeriesId: lcId,
        fallbackLabel: input.experimentalLandCover.series.label,
        link: {
          module: 'climate',
          geography: geography.geo_id,
          indicator: lcId,
          period: input.experimentalLandCover.observation?.period_id ?? null,
          labelKey: 'stories.links.openClimate',
        },
      }),
    );
  }

  const irrId = input.irrigation.series?.series_id ?? 'faostat.rl.6690.5110';
  statements.push(
    buildSeriesStatement({
      id: 'irrigation',
      factId: 'irrigation',
      slot: input.irrigation,
      geography,
      fallbackSeriesId: irrId,
      fallbackLabel: { en: 'Land area equipped for irrigation', fr: 'Superficie équipée pour l’irrigation' },
      link: {
        module: 'climate',
        geography: geography.geo_id,
        indicator: irrId,
        period: input.irrigation.observation?.period_id ?? null,
        labelKey: 'stories.links.openClimate',
      },
    }),
  );

  const wsId = input.waterStress.series?.series_id ?? 'faostat.sdgb.24027-_T.6121';
  statements.push(
    buildSeriesStatement({
      id: 'water-stress',
      factId: 'water_stress',
      slot: input.waterStress,
      geography,
      fallbackSeriesId: wsId,
      fallbackLabel: { en: 'Level of water stress (SDG 6.4.2)', fr: 'Niveau de stress hydrique (ODD 6.4.2)' },
      link: {
        module: 'climate',
        geography: geography.geo_id,
        indicator: wsId,
        period: input.waterStress.observation?.period_id ?? null,
        labelKey: 'stories.links.openClimate',
      },
    }),
  );

  const yldId = input.cropYield.series?.series_id ?? 'faostat.qcl.1717.5412';
  statements.push(
    buildSeriesStatement({
      id: 'crop-yield',
      factId: 'crop_yield',
      slot: input.cropYield,
      geography,
      fallbackSeriesId: yldId,
      fallbackLabel: { en: 'Crop yield', fr: 'Rendement des cultures' },
      link: {
        module: 'agriculture',
        geography: geography.geo_id,
        indicator: yldId,
        period: input.cropYield.observation?.period_id ?? null,
        labelKey: 'stories.links.openAgriculture',
      },
    }),
  );

  // Emissions by separate scope: farm gate and agrifood systems are NEVER added together, and flag F is excluded (D-111).
  const fgId = input.farmGateEmissions.series?.series_id ?? 'faostat.gt.6996.723113.source-3050';
  statements.push(
    buildSeriesStatement({
      id: 'emissions-farm-gate',
      factId: 'emissions_farm_gate',
      slot: input.farmGateEmissions,
      geography,
      fallbackSeriesId: fgId,
      fallbackLabel: {
        en: 'Farm-gate emissions (CO2 equivalent, AR5)',
        fr: 'Émissions à la ferme (équivalent CO2, AR5)',
      },
      link: {
        module: 'climate',
        geography: geography.geo_id,
        indicator: fgId,
        period: input.farmGateEmissions.observation?.period_id ?? null,
        labelKey: 'stories.links.openClimate',
      },
      excludeForecast: true,
    }),
  );

  const afId = input.agrifoodEmissions.series?.series_id ?? 'faostat.gt.6518.723113.source-3050';
  statements.push(
    buildSeriesStatement({
      id: 'emissions-agrifood',
      factId: 'emissions_agrifood',
      slot: input.agrifoodEmissions,
      geography,
      fallbackSeriesId: afId,
      fallbackLabel: {
        en: 'Agrifood-system emissions (CO2 equivalent, AR5)',
        fr: 'Émissions des systèmes agroalimentaires (équivalent CO2, AR5)',
      },
      link: {
        module: 'climate',
        geography: geography.geo_id,
        indicator: afId,
        period: input.agrifoodEmissions.observation?.period_id ?? null,
        labelKey: 'stories.links.openClimate',
      },
      excludeForecast: true,
    }),
  );

  // Enforce M4-02 climate comparability rule (`compareSeries`) between the two emissions scopes.
  if (input.farmGateEmissions.series && input.agrifoodEmissions.series) {
    const blocked = climateComparisonBlockedStatement(
      'emissions-scope-guard',
      input.farmGateEmissions.series,
      input.agrifoodEmissions.series,
      geography,
    );
    if (blocked) statements.push(blocked);
  }

  const notes: StoryNote[] = [
    { id: 'flag-f-d111', key: 'stories.notes.flagFExcludedD111' },
    { id: 'emissions-scopes', key: 'stories.notes.emissionsScopesSeparate' },
    { id: 'water-stress-100', key: 'stories.notes.waterStressAbove100' },
    { id: 'experimental-lc', key: 'stories.notes.experimentalLandCover' },
    { id: 'native-periods', key: 'stories.notes.nativePeriods' },
    { id: 'non-causal', key: 'stories.notes.nonCausal' },
  ];

  return {
    presetId: 'resource-use-production',
    geoId: geography.geo_id,
    geoLabel: geography.label,
    commodity: input.cropYield.series?.item.code ?? null,
    commodityLabel: input.cropYield.series?.item.label ?? null,
    partnerGeoId: null,
    reductionPct: null,
    bilateralAvailable: false,
    statements,
    notes,
  };
}
