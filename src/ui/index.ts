// Public surface of src/ui: shared presentational pieces and the indicator view (M2-07).
export { downloadText } from './download';
export { TrendChart, type TrendChartProps, type TrendPoint } from './TrendChart';
export { IndicatorView, type IndicatorViewProps, periodKind, periodText, TableSection } from './indicator/IndicatorView';
export { ClimateMethod } from './indicator/ClimateMethod';
export { ClimatePresetNotes } from './ClimatePresetNotes';
export { rangeLabels } from './indicator/text';
export * from './indicator/model';
export * from './indicator/change';
export { ChangeSection } from './indicator/ChangeSection';
export { csvFor, exportFileName, exportRows, metadata, type MetadataInput } from './indicator/exports';
export { CompareChart, type CompareChartProps, type CompareLine } from './CompareChart';
export { ScatterChart, type ScatterChartProps, type ScatterPlotPoint } from './ScatterChart';
export { assignSlots, COMPARE_COLOURS } from './compare';
export { latestObservation, WORLD_GEO_IDS, worldGeoId } from './world';
export { sourceText, ValueCard, type ValueCardProps } from './ValueCard';
export { saveDataRequested } from './bandwidth';
export { CommodityThread, type CommodityThreadProps, tradeSeriesOf } from './CommodityThread';
