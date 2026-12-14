// Story Presets 1 and 5 (M5-05; BUILD_BRIEF 6.3, R-STORY 1 & 5, R-STAT-01, R-STAT-02, P-TR-12).
// - Preset 1: Production, trade, and food security (cereal production & yield, validated FBS import
//   dependence, observed top suppliers with exact tie handling, and PoU & FIES kept distinct with
//   their own multi-year periods).
// - Preset 5: Trade exposure (reported TCL total, FBS dependency, observed supplier shares with both
//   denominators, conditional HHI, and static hypothetical supplier loss via `exposure` from
//   `src/core/trade/metrics.ts`, labelled hypothetical with no substitution or price forecast).
// Both degrade cleanly with an explicit availability notice when bilateral TM shards are absent
// under owner action 12 (D-123).
import type { Geography, LocalisedText, Period, Series, SourceRelease } from '../contracts';
import { DEFAULT_STORY_REDUCTION_PCT } from '../state/model';
import { exposure, share } from '../trade/metrics';
import { partnerBreakdown, type PartnerValue, tradeConcentration } from '../trade/partners';
import {
  buildDerivedFact,
  buildSeriesStatement,
  topTiedPartners,
} from './engine';
import type {
  StoryBilateralInput,
  StoryCatalogueContext,
  StoryFact,
  StoryNote,
  StoryResult,
  StorySeriesSlot,
  StoryStatement,
} from './types';

const PERCENT_UNIT: Series['unit'] = { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 };
const INDEX_UNIT: Series['unit'] = { code: 'index', label: { en: 'index (0–1)', fr: 'indice (0–1)' }, multiplier: 1 };

const yearOf = (periodId: string | null | undefined): string | null =>
  periodId && /^\d{4}$/.test(periodId) ? periodId : null;

function partnerValuesForFlow(
  bilateral: StoryBilateralInput,
  periodId: string,
  geoById: ReadonlyMap<string, Geography>,
): { values: PartnerValue[]; flagsByPartner: Map<string, string[]>; unit: Series['unit'] } {
  const matching = bilateral.rows.filter(
    (r) => r.period_id === periodId && r.direction === 'import' && r.measure === 'value' && r.partner_geo_id !== null,
  );
  const unit: Series['unit'] = matching[0]?.unit ?? {
    code: '1000 USD',
    label: { en: 'thousand US dollars', fr: 'milliers de dollars des États-Unis' },
    multiplier: 1000,
  };
  const flagsByPartner = new Map<string, string[]>();
  const values: PartnerValue[] = matching.map((r) => {
    const pid = r.partner_geo_id as string;
    flagsByPartner.set(pid, [...r.flags]);
    return {
      partner_geo_id: pid,
      geo_type: geoById.get(pid)?.geo_type ?? 'custom',
      value: r.numeric_value,
    };
  });
  return { values, flagsByPartner, unit };
}

function buildTradeLoadFact(
  factId: string,
  commodity: string,
  commodityLabel: LocalisedText,
  geography: Geography,
  loadState: 'held' | 'error',
): StoryFact {
  return {
    factId,
    seriesId: `faostat.tm.${commodity}.5622`,
    seriesLabel: {
      en: `Bilateral import value, ${commodityLabel.en}`,
      fr: `Valeur des importations bilatérales : ${commodityLabel.fr}`,
    },
    geoId: geography.geo_id,
    geoLabel: geography.label,
    periodId: null,
    period: null,
    rawValue: null,
    numericValue: null,
    unit: { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars des États-Unis' }, multiplier: 1000 },
    displayPrecision: 0,
    status: loadState === 'held' ? 'not_loaded_held' : 'not_loaded_error',
    loadState,
    qualifier: null,
    flags: [],
    sourceReleaseId: null,
    sourceEdition: null,
    sourcePublisher: null,
    sourceCitation: null,
    sourceLicenceId: null,
    provenance: { kind: 'faostat' },
    denominator: 'none',
    hypothetical: false,
    experimental: false,
    climateMeta: null,
  };
}

function buildTopSuppliersStatement(opts: {
  id: string;
  ctx: StoryCatalogueContext;
  geography: Geography;
  commodity: string;
  commodityLabel: LocalisedText;
  importTotalSlot: StorySeriesSlot;
  bilateral: StoryBilateralInput;
}): {
  statement: StoryStatement;
  periodId: string | null;
  period: Period | null;
  reportedTotal: number | null;
  partnerValues: PartnerValue[];
  unit: Series['unit'];
  flagsByPartner: Map<string, string[]>;
  leaders: { partner_geo_id: string; value: number }[];
  ranked: { partner_geo_id: string; value: number }[];
} {
  const { id, ctx, geography, commodity, commodityLabel, importTotalSlot, bilateral } = opts;
  const tclSeriesId = importTotalSlot.series?.series_id ?? `faostat.tcl.${commodity}.5622`;
  const tradeLink = {
    module: 'trade' as const,
    geography: geography.geo_id,
    indicator: tclSeriesId,
    labelKey: 'stories.links.openTrade',
  };
  const emptyResult = {
    periodId: null,
    period: null,
    reportedTotal: null,
    partnerValues: [] as PartnerValue[],
    unit: { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars des États-Unis' }, multiplier: 1000 },
    flagsByPartner: new Map<string, string[]>(),
    leaders: [] as { partner_geo_id: string; value: number }[],
    ranked: [] as { partner_geo_id: string; value: number }[],
  };

  if (!bilateral.available) {
    return {
      ...emptyResult,
      statement: {
        id,
        templateKey: 'stories.statements.bilateralUnavailable',
        kind: 'notice',
        params: { area: geography.label, commodity: commodityLabel },
        facts: [],
        link: tradeLink,
        hypothetical: false,
      },
    };
  }

  if (bilateral.loadState === 'held' || bilateral.loadState === 'error') {
    const fact = buildTradeLoadFact('bilateral_imports', commodity, commodityLabel, geography, bilateral.loadState);
    return {
      ...emptyResult,
      statement: {
        id,
        templateKey: bilateral.loadState === 'held' ? 'stories.statements.seriesHeld' : 'stories.statements.seriesError',
        kind: 'notice',
        params: { area: geography.label, seriesLabel: fact.seriesLabel, factId: fact.factId },
        facts: [fact],
        link: tradeLink,
        hypothetical: false,
      },
    };
  }

  const totalObs = importTotalSlot.loadState === 'ready' ? importTotalSlot.observation : null;
  const periodId = yearOf(totalObs?.period_id);
  const period = periodId ? (ctx.periodById.get(periodId) ?? importTotalSlot.period) : null;
  const reportedTotal = totalObs && totalObs.status !== 'censored' ? totalObs.numeric_value : null;

  if (!periodId) {
    return {
      ...emptyResult,
      statement: {
        id,
        templateKey: 'stories.statements.suppliersNoTotal',
        kind: 'unavailable',
        params: { area: geography.label, commodity: commodityLabel },
        facts: [],
        link: tradeLink,
        hypothetical: false,
      },
    };
  }

  const { values, flagsByPartner, unit } = partnerValuesForFlow(bilateral, periodId, ctx.geoById);
  const breakdown = partnerBreakdown(geography.geo_id, values, reportedTotal);
  const { topValue, leaders, ranked } = topTiedPartners(geography.geo_id, values);

  if (leaders.length === 0 || topValue === null) {
    return {
      ...emptyResult,
      periodId,
      period,
      reportedTotal,
      partnerValues: values,
      unit,
      flagsByPartner,
      statement: {
        id,
        templateKey: 'stories.statements.suppliersEmpty',
        kind: 'observation',
        params: { area: geography.label, commodity: commodityLabel, periodId },
        facts: [],
        link: { ...tradeLink, period: periodId },
        hypothetical: false,
      },
    };
  }

  const tmSeriesId = `faostat.tm.${commodity}.5622`;
  const tmSource: SourceRelease | null = bilateral.source;
  const shareOfTotal = share(topValue, reportedTotal);
  const shareOfObserved = share(topValue, breakdown.identified);
  const facts: StoryFact[] = [];

  for (const leader of leaders) {
    const partnerGeo = ctx.geoById.get(leader.partner_geo_id);
    const partnerLabel = partnerGeo?.label ?? { en: leader.partner_geo_id, fr: leader.partner_geo_id };
    facts.push({
      factId: leaders.length === 1 ? 'top_supplier_value' : `tied_supplier_value_${leader.partner_geo_id}`,
      seriesId: tmSeriesId,
      seriesLabel: {
        en: `Reported imports from ${partnerLabel.en} (${commodityLabel.en})`,
        fr: `Importations déclarées en provenance de ${partnerLabel.fr} (${commodityLabel.fr})`,
      },
      geoId: geography.geo_id,
      geoLabel: geography.label,
      periodId,
      period,
      rawValue: String(leader.value),
      numericValue: leader.value,
      unit,
      displayPrecision: 0,
      status: 'observed',
      loadState: 'ready',
      qualifier: null,
      flags: flagsByPartner.get(leader.partner_geo_id) ?? [],
      sourceReleaseId: tmSource?.source_release_id ?? null,
      sourceEdition: tmSource?.edition ?? null,
      sourcePublisher: tmSource?.publisher ?? null,
      sourceCitation: tmSource?.citation ?? null,
      sourceLicenceId: tmSource?.licence_id ?? null,
      provenance: { kind: 'faostat' },
      denominator: 'none',
      hypothetical: false,
      experimental: false,
      climateMeta: null,
    });
  }

  facts.push(
    buildDerivedFact({
      factId: 'top_supplier_share_total',
      seriesId: `derived.supplier_share_total.tm.${commodity}.5622`,
      seriesLabel: {
        en: `Share of official reported total (${commodityLabel.en})`,
        fr: `Part du total officiel déclaré (${commodityLabel.fr})`,
      },
      geography,
      periodId,
      period,
      numericValue: shareOfTotal,
      unit: PERCENT_UNIT,
      displayPrecision: 1,
      methodId: 'share_of_reported_total',
      formula: '100 * partner_imports / reported_tcl_total',
      inputs: [tmSeriesId, tclSeriesId],
      denominator: 'reported_total',
      source: tmSource,
    }),
    buildDerivedFact({
      factId: 'top_supplier_share_observed',
      seriesId: `derived.supplier_share_observed.tm.${commodity}.5622`,
      seriesLabel: {
        en: `Share of observed identified-partner imports (${commodityLabel.en})`,
        fr: `Part des importations de partenaires identifiés observés (${commodityLabel.fr})`,
      },
      geography,
      periodId,
      period,
      numericValue: shareOfObserved,
      unit: PERCENT_UNIT,
      displayPrecision: 1,
      methodId: 'share_of_observed_partners',
      formula: '100 * partner_imports / sum_identified_partner_imports',
      inputs: [tmSeriesId],
      denominator: 'identified_partner_sum',
      source: tmSource,
    }),
  );

  const leaderLabels = leaders.map((l) => ctx.geoById.get(l.partner_geo_id)?.label ?? { en: l.partner_geo_id, fr: l.partner_geo_id });

  const singlePartner = leaderLabels[0];
  const statement: StoryStatement =
    leaders.length === 1 && singlePartner
      ? {
          id,
          templateKey: 'stories.statements.topSupplier',
          kind: 'ranking',
          params: {
            area: geography.label,
            commodity: commodityLabel,
            partner: singlePartner,
            periodId,
            factId: 'top_supplier_share_total',
            secondFactId: 'top_supplier_share_observed',
            denominator: 'reported_total',
            coveragePct: breakdown.coverage,
            partnerCount: breakdown.identifiedPartners,
          },
          facts,
          link: { ...tradeLink, period: periodId, partner: leaders[0]?.partner_geo_id ?? null },
          hypothetical: false,
        }
      : {
          id,
          templateKey: 'stories.statements.tiedTopSuppliers',
          kind: 'ranking',
          params: {
            area: geography.label,
            commodity: commodityLabel,
            partners: leaderLabels,
            tiedCount: leaders.length,
            periodId,
            factId: 'top_supplier_share_total',
            secondFactId: 'top_supplier_share_observed',
            denominator: 'reported_total',
            coveragePct: breakdown.coverage,
            partnerCount: breakdown.identifiedPartners,
          },
          facts,
          link: { ...tradeLink, period: periodId },
          hypothetical: false,
        };

  return {
    statement,
    periodId,
    period,
    reportedTotal,
    partnerValues: values,
    unit,
    flagsByPartner,
    leaders,
    ranked,
  };
}

export interface Preset1Input {
  ctx: StoryCatalogueContext;
  geography: Geography;
  commodity: string;
  commodityLabel: LocalisedText;
  cerealProduction: StorySeriesSlot;
  cerealYield: StorySeriesSlot;
  importTotal: StorySeriesSlot;
  fbsImportDependency: StorySeriesSlot;
  pou: StorySeriesSlot;
  fies: StorySeriesSlot;
  bilateral: StoryBilateralInput;
}

/** Preset 1 (R-STORY 1): Production, trade, and food security. */
export function buildProductionTradeFoodSecurityStory(input: Preset1Input): StoryResult {
  const { ctx, geography, commodity, commodityLabel } = input;
  const statements: StoryStatement[] = [];

  const prodSeriesId = input.cerealProduction.series?.series_id ?? 'faostat.qcl.1717.5510';
  statements.push(
    buildSeriesStatement({
      id: 'cereal-production',
      factId: 'cereal_production',
      slot: input.cerealProduction,
      geography,
      fallbackSeriesId: prodSeriesId,
      fallbackLabel: { en: 'Cereal production', fr: 'Production de céréales' },
      link: {
        module: 'agriculture',
        geography: geography.geo_id,
        indicator: prodSeriesId,
        period: input.cerealProduction.observation?.period_id ?? null,
        labelKey: 'stories.links.openAgriculture',
      },
    }),
  );

  const yieldSeriesId = input.cerealYield.series?.series_id ?? 'faostat.qcl.1717.5412';
  statements.push(
    buildSeriesStatement({
      id: 'cereal-yield',
      factId: 'cereal_yield',
      slot: input.cerealYield,
      geography,
      fallbackSeriesId: yieldSeriesId,
      fallbackLabel: { en: 'Cereal yield', fr: 'Rendement des céréales' },
      link: {
        module: 'agriculture',
        geography: geography.geo_id,
        indicator: yieldSeriesId,
        period: input.cerealYield.observation?.period_id ?? null,
        labelKey: 'stories.links.openAgriculture',
      },
    }),
  );

  const depSeriesId = input.fbsImportDependency.series?.series_id ?? `derived.import_dependency.fbs.${commodity}`;
  statements.push(
    buildSeriesStatement({
      id: 'import-dependency',
      factId: 'fbs_import_dependency',
      slot: input.fbsImportDependency,
      geography,
      fallbackSeriesId: depSeriesId,
      fallbackLabel: {
        en: `Food-balance import dependency (${commodityLabel.en})`,
        fr: `Dépendance aux importations du bilan alimentaire (${commodityLabel.fr})`,
      },
      valueTemplateKey: 'stories.statements.fbsDependencyValue',
      denominator: 'domestic_supply_P_plus_M_minus_X',
      link: {
        module: 'trade',
        geography: geography.geo_id,
        indicator: input.importTotal.series?.series_id ?? depSeriesId,
        period: input.fbsImportDependency.observation?.period_id ?? null,
        labelKey: 'stories.links.openTrade',
      },
    }),
  );

  const suppliers = buildTopSuppliersStatement({
    id: 'main-suppliers',
    ctx,
    geography,
    commodity,
    commodityLabel,
    importTotalSlot: input.importTotal,
    bilateral: input.bilateral,
  });
  statements.push(suppliers.statement);

  const pouSeriesId = input.pou.series?.series_id ?? 'faostat.fs.210041.6121';
  const pouStatement = buildSeriesStatement({
    id: 'pou',
    factId: 'pou',
    slot: input.pou,
    geography,
    fallbackSeriesId: pouSeriesId,
    fallbackLabel: { en: 'Prevalence of undernourishment', fr: 'Prévalence de la sous-alimentation' },
    denominator: 'total_population',
    link: {
      module: 'food-security',
      geography: geography.geo_id,
      indicator: pouSeriesId,
      period: input.pou.observation?.period_id ?? null,
      labelKey: 'stories.links.openFoodSecurity',
    },
  });
  statements.push(pouStatement);

  const fiesSeriesId = input.fies.series?.series_id ?? 'faostat.fs.210091.6121';
  const fiesStatement = buildSeriesStatement({
    id: 'fies',
    factId: 'fies',
    slot: input.fies,
    geography,
    fallbackSeriesId: fiesSeriesId,
    fallbackLabel: { en: 'Food insecurity (FIES)', fr: 'Insécurité alimentaire (FIES)' },
    denominator: 'total_population',
    link: {
      module: 'food-security',
      geography: geography.geo_id,
      indicator: fiesSeriesId,
      period: input.fies.observation?.period_id ?? null,
      labelKey: 'stories.links.openFoodSecurity',
    },
  });
  statements.push(fiesStatement);

  const pouFact = pouStatement.facts[0];
  const fiesFact = fiesStatement.facts[0];
  if (pouFact?.periodId && fiesFact?.periodId && pouFact.periodId !== fiesFact.periodId) {
    statements.push({
      id: 'food-security-periods-differ',
      templateKey: 'stories.statements.periodsDifferNotice',
      kind: 'notice',
      params: {
        seriesLabel: pouFact.seriesLabel,
        secondSeriesLabel: fiesFact.seriesLabel,
        periodId: pouFact.periodId,
        secondPeriodId: fiesFact.periodId,
      },
      facts: [],
      link: null,
      hypothetical: false,
    });
  }

  const notes: StoryNote[] = [
    { id: 'non-causal', key: 'stories.notes.nonCausal' },
    { id: 'native-periods', key: 'stories.notes.nativePeriods' },
    { id: 'pou-fies', key: 'stories.notes.pouFiesDistinct' },
    { id: 'fbs-def', key: 'stories.notes.fbsVsFsDependency' },
    { id: 'denominators', key: 'stories.notes.tradeDenominators' },
  ];
  if (!input.bilateral.available) {
    notes.push({ id: 'owner-12', key: 'stories.notes.bilateralOwnerAction12' });
  }

  return {
    presetId: 'production-trade-food-security',
    geoId: geography.geo_id,
    geoLabel: geography.label,
    commodity,
    commodityLabel,
    partnerGeoId: suppliers.leaders[0]?.partner_geo_id ?? null,
    reductionPct: null,
    bilateralAvailable: input.bilateral.available,
    statements,
    notes,
  };
}

export interface Preset5Input {
  ctx: StoryCatalogueContext;
  geography: Geography;
  commodity: string;
  commodityLabel: LocalisedText;
  importTotal: StorySeriesSlot;
  fbsImportDependency: StorySeriesSlot;
  bilateral: StoryBilateralInput;
  /** Optional chosen partner for the static hypothetical reduction; defaults to top supplier. */
  selectedPartnerGeoId?: string | null;
  /** Hypothetical percentage reduction (1–100); defaults to 25 %. */
  reductionPct?: number | null;
}

/** Preset 5 (R-STORY 5, P-TR-12): Trade exposure and static hypothetical supplier loss. */
export function buildTradeExposureStory(input: Preset5Input): StoryResult {
  const { ctx, geography, commodity, commodityLabel } = input;
  const rawPct = input.reductionPct ?? DEFAULT_STORY_REDUCTION_PCT;
  const reductionPct = Number.isFinite(rawPct) && rawPct >= 1 && rawPct <= 100 ? Math.round(rawPct) : DEFAULT_STORY_REDUCTION_PCT;
  const statements: StoryStatement[] = [];

  const tclSeriesId = input.importTotal.series?.series_id ?? `faostat.tcl.${commodity}.5622`;
  statements.push(
    buildSeriesStatement({
      id: 'reported-total',
      factId: 'reported_import_total',
      slot: input.importTotal,
      geography,
      fallbackSeriesId: tclSeriesId,
      fallbackLabel: {
        en: `Official import value total (${commodityLabel.en})`,
        fr: `Total officiel de la valeur des importations (${commodityLabel.fr})`,
      },
      link: {
        module: 'trade',
        geography: geography.geo_id,
        indicator: tclSeriesId,
        period: input.importTotal.observation?.period_id ?? null,
        labelKey: 'stories.links.openTrade',
      },
    }),
  );

  const depSeriesId = input.fbsImportDependency.series?.series_id ?? `derived.import_dependency.fbs.${commodity}`;
  statements.push(
    buildSeriesStatement({
      id: 'fbs-dependency',
      factId: 'fbs_import_dependency',
      slot: input.fbsImportDependency,
      geography,
      fallbackSeriesId: depSeriesId,
      fallbackLabel: {
        en: `Food-balance import dependency (${commodityLabel.en})`,
        fr: `Dépendance aux importations du bilan alimentaire (${commodityLabel.fr})`,
      },
      valueTemplateKey: 'stories.statements.fbsDependencyValue',
      denominator: 'domestic_supply_P_plus_M_minus_X',
      link: {
        module: 'trade',
        geography: geography.geo_id,
        indicator: tclSeriesId,
        period: input.fbsImportDependency.observation?.period_id ?? null,
        labelKey: 'stories.links.openTrade',
      },
    }),
  );

  const suppliers = buildTopSuppliersStatement({
    id: 'observed-suppliers',
    ctx,
    geography,
    commodity,
    commodityLabel,
    importTotalSlot: input.importTotal,
    bilateral: input.bilateral,
  });
  statements.push(suppliers.statement);

  let activePartnerId: string | null = null;

  if (input.bilateral.available && input.bilateral.loadState === 'ready' && suppliers.periodId && suppliers.ranked.length > 0) {
    const periodId = suppliers.periodId;
    const period = suppliers.period;
    const breakdown = partnerBreakdown(geography.geo_id, suppliers.partnerValues, suppliers.reportedTotal);
    const conc = tradeConcentration(geography.geo_id, suppliers.partnerValues, suppliers.reportedTotal);
    const tmSeriesId = `faostat.tm.${commodity}.5622`;

    if (conc.withheld === null && conc.hhi !== null && conc.topThree !== null) {
      statements.push({
        id: 'concentration',
        templateKey: 'stories.statements.tradeConcentration',
        kind: 'ranking',
        params: {
          area: geography.label,
          commodity: commodityLabel,
          periodId,
          hhi: conc.hhi,
          coveragePct: conc.coverage,
          factId: 'hhi',
          secondFactId: 'top_three_share',
          denominator: 'identified_partner_sum',
        },
        facts: [
          buildDerivedFact({
            factId: 'hhi',
            seriesId: `derived.hhi.tm.${commodity}.5622`,
            seriesLabel: { en: 'Conditional HHI (0–1 scale)', fr: 'IHH conditionnel (échelle 0–1)' },
            geography,
            periodId,
            period,
            numericValue: conc.hhi,
            unit: INDEX_UNIT,
            displayPrecision: 3,
            methodId: 'conditional_hhi',
            formula: 'sum((v_i / sum_identified)^2), 0-1 scale',
            inputs: [tmSeriesId],
            denominator: 'identified_partner_sum',
            source: input.bilateral.source,
          }),
          buildDerivedFact({
            factId: 'top_three_share',
            seriesId: `derived.top_three.tm.${commodity}.5622`,
            seriesLabel: {
              en: 'Top three suppliers share of official total',
              fr: 'Part des trois premiers fournisseurs dans le total officiel',
            },
            geography,
            periodId,
            period,
            numericValue: conc.topThree,
            unit: PERCENT_UNIT,
            displayPrecision: 1,
            methodId: 'top_three_share_of_total',
            formula: '100 * sum_top3_identified / reported_tcl_total',
            inputs: [tmSeriesId, tclSeriesId],
            denominator: 'reported_total',
            source: input.bilateral.source,
          }),
        ],
        link: {
          module: 'trade',
          geography: geography.geo_id,
          indicator: tclSeriesId,
          period: periodId,
          labelKey: 'stories.links.openTrade',
        },
        hypothetical: false,
      });
    } else {
      statements.push({
        id: 'concentration-withheld',
        templateKey: 'stories.statements.tradeConcentrationWithheld',
        kind: 'notice',
        params: {
          area: geography.label,
          commodity: commodityLabel,
          periodId,
          withheldReason: conc.withheld ?? 'no_identified_partners',
          coveragePct: conc.coverage,
        },
        facts: [],
        link: {
          module: 'trade',
          geography: geography.geo_id,
          indicator: tclSeriesId,
          period: periodId,
          labelKey: 'stories.links.openTrade',
        },
        hypothetical: false,
      });
    }

    const picked =
      (input.selectedPartnerGeoId ? suppliers.ranked.find((p) => p.partner_geo_id === input.selectedPartnerGeoId) : undefined) ??
      suppliers.leaders[0];

    if (picked) {
      activePartnerId = picked.partner_geo_id;
      const partnerLabel = ctx.geoById.get(picked.partner_geo_id)?.label ?? { en: picked.partner_geo_id, fr: picked.partner_geo_id };
      const expTotal = exposure(picked.value, reductionPct, suppliers.reportedTotal);
      const expObserved = exposure(picked.value, reductionPct, breakdown.identified);

      statements.push({
        id: 'hypothetical-exposure',
        templateKey: 'stories.statements.hypotheticalExposure',
        kind: 'hypothetical',
        params: {
          area: geography.label,
          commodity: commodityLabel,
          partner: partnerLabel,
          periodId,
          reductionPct,
          factId: 'hypothetical_loss_amount',
          secondFactId: 'hypothetical_share_official_total',
          denominator: 'reported_total',
        },
        facts: [
          buildDerivedFact({
            factId: 'hypothetical_loss_amount',
            seriesId: `derived.exposure_amount.tm.${commodity}.5622`,
            seriesLabel: {
              en: `Hypothetical ${reductionPct}% reduction in imports from ${partnerLabel.en}`,
              fr: `Réduction hypothétique de ${reductionPct}\u202f% des importations depuis ${partnerLabel.fr}`,
            },
            geography,
            periodId,
            period,
            numericValue: expTotal.amount,
            unit: suppliers.unit,
            displayPrecision: 0,
            methodId: 'static_supplier_exposure',
            formula: 'partner_imports * reduction_pct / 100 (static observed-share arithmetic)',
            inputs: [tmSeriesId],
            denominator: 'none',
            source: input.bilateral.source,
            hypothetical: true,
          }),
          buildDerivedFact({
            factId: 'hypothetical_share_official_total',
            seriesId: `derived.exposure_share_total.tm.${commodity}.5622`,
            seriesLabel: {
              en: 'Hypothetical loss as share of official reported total',
              fr: 'Perte hypothétique en part du total officiel déclaré',
            },
            geography,
            periodId,
            period,
            numericValue: expTotal.share,
            unit: PERCENT_UNIT,
            displayPrecision: 1,
            methodId: 'static_supplier_exposure_total_share',
            formula: '100 * (partner_imports * reduction_pct / 100) / reported_tcl_total',
            inputs: [tmSeriesId, tclSeriesId],
            denominator: 'reported_total',
            source: input.bilateral.source,
            hypothetical: true,
          }),
          buildDerivedFact({
            factId: 'hypothetical_share_observed',
            seriesId: `derived.exposure_share_observed.tm.${commodity}.5622`,
            seriesLabel: {
              en: 'Hypothetical loss as share of observed identified-partner imports',
              fr: 'Perte hypothétique en part des importations de partenaires identifiés observés',
            },
            geography,
            periodId,
            period,
            numericValue: expObserved.share,
            unit: PERCENT_UNIT,
            displayPrecision: 1,
            methodId: 'static_supplier_exposure_observed_share',
            formula: '100 * (partner_imports * reduction_pct / 100) / sum_identified_partner_imports',
            inputs: [tmSeriesId],
            denominator: 'identified_partner_sum',
            source: input.bilateral.source,
            hypothetical: true,
          }),
        ],
        link: {
          module: 'trade',
          geography: geography.geo_id,
          indicator: tclSeriesId,
          period: periodId,
          partner: picked.partner_geo_id,
          labelKey: 'stories.links.openTrade',
        },
        hypothetical: true,
      });
    }
  }

  const notes: StoryNote[] = [
    { id: 'hypothetical-static', key: 'stories.notes.hypotheticalStatic' },
    { id: 'trade-denominators', key: 'stories.notes.tradeDenominators' },
    { id: 'fbs-def', key: 'stories.notes.fbsVsFsDependency' },
    { id: 'non-causal', key: 'stories.notes.nonCausal' },
  ];
  if (!input.bilateral.available) {
    notes.push({ id: 'owner-12', key: 'stories.notes.bilateralOwnerAction12' });
  }

  return {
    presetId: 'trade-exposure',
    geoId: geography.geo_id,
    geoLabel: geography.label,
    commodity,
    commodityLabel,
    partnerGeoId: activePartnerId,
    reductionPct,
    bilateralAvailable: input.bilateral.available,
    statements,
    notes,
  };
}
