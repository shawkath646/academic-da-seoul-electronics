import React, { useState } from 'react';
import type { SeoulDataSet } from '../types';
import { SEOUL_DISTRICT_PATHS, HAN_RIVER_PATH, type DistrictPath } from '../data/seoulMapPaths';
import { formatKRW, formatWon, shortCategory } from '../utils/formatters';
import { COMPUTERS, LEGACY, WINNER, computeBusynessWindows, getCategoryData, getPairInfo } from '../utils/analysis';
import { Card, LegendDot } from './ui';

interface SeoulMapProps {
  data: SeoulDataSet;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  selectedCategory: string;
}

export const SeoulMap: React.FC<SeoulMapProps> = ({
  data,
  selectedDistrict,
  onSelectDistrict,
  selectedCategory,
}) => {
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);

  const hoveredPair = hoveredDistrict ? getPairInfo(data, hoveredDistrict, selectedCategory) : undefined;
  const hoveredSummary = hoveredDistrict
    ? getCategoryData(data.district_summaries[hoveredDistrict], selectedCategory)
    : undefined;
  const hoveredBusyness = computeBusynessWindows(hoveredSummary);
  const hoveredH1Sales = (hoveredSummary?.quarters || [])
    .filter((q) => q.q === '20261' || q.q === '20262')
    .reduce((s, q) => s + q.sales, 0);

  const selectedPath = SEOUL_DISTRICT_PATHS.find((d) => d.name === selectedDistrict);
  const selectedPair = getPairInfo(data, selectedDistrict, selectedCategory);

  const isTopPick = (distName: string, rank: number | null | undefined) => {
    if (selectedCategory === 'Overall' || selectedCategory === COMPUTERS) {
      return distName === WINNER;
    }
    return rank !== null && rank !== undefined && (
      (selectedCategory === 'Home Appliances' && rank === 2) ||
      (selectedCategory === 'Mobile Phones' && rank === 5)
    );
  };

  return (
    <Card as="figure" className="p-4 sm:p-5 flex flex-col justify-between select-none">
      {/* Header & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line">
        <h3 className="text-base font-semibold text-ink">
          Shopping Activity Across Seoul&apos;s 25 Districts · {selectedCategory === 'Overall' ? 'All Electronics' : shortCategory(selectedCategory)}
        </h3>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <LegendDot color="var(--pos)" label="Top Pick" />
          <LegendDot color="var(--qual)" label="Growing Market" />
          <LegendDot color="var(--neg)" label="Sales Decline" />
          <LegendDot color="var(--map-base)" label="Other" />
        </div>
      </div>

      {/* SVG Geographic Canvas (no overlay tooltip so map stays unobstructed) */}
      <div className="relative w-full flex items-center justify-center py-1">
        <svg
          viewBox="0 0 800 620"
          role="img"
          aria-label="Interactive map of Seoul's 25 autonomous districts"
          className="w-full h-auto max-h-145"
          onMouseLeave={() => setHoveredDistrict(null)}
        >
          <defs>
            <clipPath id="seoulBoundaryClip">
              {SEOUL_DISTRICT_PATHS.map((d) => (
                <path key={`clip-${d.id}`} d={d.path} />
              ))}
            </clipPath>
          </defs>

          {/* Subtle Regional Orientation Labels */}
          <text
            x="42"
            y="58"
            fill="var(--muted)"
            fontSize="11"
            fontWeight="600"
            letterSpacing="1.4"
            opacity="0.55"
          >
            GANGBUK · NORTH OF HAN RIVER
          </text>
          <text
            x="42"
            y="596"
            fill="var(--muted)"
            fontSize="11"
            fontWeight="600"
            letterSpacing="1.4"
            opacity="0.55"
          >
            GANGNAM · SOUTH OF HAN RIVER
          </text>

          {/* 1. District Polygons */}
          <g id="districts-layer">
            {SEOUL_DISTRICT_PATHS.map((d: DistrictPath) => {
              const pair = getPairInfo(data, d.name, selectedCategory);
              const qualifies = Boolean(pair?.qualifies);
              const topPick = isTopPick(d.name, pair?.pilot_rank);
              const isLegacyDrop =
                d.name === LEGACY && (pair ? pair.sales_gain < 0 : true);
              const isSteepDrop = !qualifies && (pair?.sales_gain ?? 0) <= -10e9;
              const isSelected = selectedDistrict === d.name;
              const isHovered = hoveredDistrict === d.name;

              let fill = 'var(--map-base)';
              let fillOpacity = isHovered ? 0.95 : 1;

              if (topPick) {
                fill = 'var(--pos)';
                fillOpacity = isSelected ? 0.92 : isHovered ? 0.85 : 0.78;
              } else if (qualifies) {
                fill = 'var(--qual)';
                fillOpacity = isSelected ? 0.85 : isHovered ? 0.75 : 0.58;
              } else if (isLegacyDrop || isSteepDrop) {
                fill = 'var(--neg)';
                fillOpacity = isSelected ? 0.78 : isHovered ? 0.68 : 0.48;
              } else if (isHovered) {
                fill = 'var(--map-hover)';
              }

              return (
                <path
                  key={d.id}
                  d={d.path}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke="var(--map-stroke)"
                  strokeWidth={1.35}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  tabIndex={0}
                  role="button"
                  aria-label={`${d.name} (${d.nameKr})`}
                  aria-pressed={isSelected}
                  className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                  onClick={() => onSelectDistrict(d.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDistrict(d.name);
                    }
                  }}
                  onMouseEnter={() => setHoveredDistrict(d.name)}
                  onFocus={() => setHoveredDistrict(d.name)}
                  onBlur={() => setHoveredDistrict(null)}
                />
              );
            })}
          </g>

          {/* 2. Clipped Han River Waterbody */}
          <g id="han-river-layer" className="pointer-events-none" clipPath="url(#seoulBoundaryClip)">
            <path
              d={HAN_RIVER_PATH}
              fillRule="evenodd"
              fill="var(--river)"
              stroke="var(--river-stroke)"
              strokeWidth="1.1"
              strokeLinejoin="round"
              opacity="0.92"
            />
            <text
              x="536"
              y="382"
              fill="var(--ink)"
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.5"
              opacity="0.7"
              className="map-label"
            >
              Han River (한강)
            </text>
          </g>

          {/* 3. Selected District crisp outline */}
          {selectedPath && (
            <g id="selected-outline" className="pointer-events-none">
              <path
                d={selectedPath.path}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* 4. Centroid Labels */}
          <g id="labels-layer" className="pointer-events-none">
            {SEOUL_DISTRICT_PATHS.map((d: DistrictPath) => {
              const pair = getPairInfo(data, d.name, selectedCategory);
              const topPick = isTopPick(d.name, pair?.pilot_rank);
              const isSelected = selectedDistrict === d.name;
              const [cx, cy] = d.centroid;

              return (
                <g key={`label-${d.id}`} transform={`translate(${cx}, ${cy})`}>
                  <text
                    x="0"
                    y="0"
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize={isSelected || topPick ? '11.5' : '10'}
                    fontWeight={isSelected || topPick ? '700' : '600'}
                    className="map-label"
                  >
                    {d.name.replace('-gu', '')}
                  </text>
                  <text
                    x="0"
                    y="12"
                    textAnchor="middle"
                    fill="var(--body)"
                    fontSize="8.8"
                    fontWeight={pair?.pilot_rank ? '600' : '500'}
                    className="map-label map-sub"
                  >
                    {d.nameKr}
                    {pair?.pilot_rank ? ` · #${pair.pilot_rank}` : ''}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Footer Summary Strip (shows hovered district inline without covering the map) */}
      <figcaption className="mt-1 pt-2.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <div className="flex items-center gap-2">
          <span>Selected District:</span>
          <strong className="font-semibold text-ink">{selectedDistrict}</strong>
          {selectedPair && (
            <span
              title="Sales change in the first half of 2026 compared with the first half of 2025"
              className={selectedPair.sales_gain >= 0 ? 'num font-medium text-pos' : 'num font-medium text-neg'}
            >
              ({formatWon(selectedPair.sales_gain)} compared with last year)
            </span>
          )}
        </div>

        {hoveredDistrict ? (
          <div className="flex flex-wrap items-center gap-2 num">
            <span>
              Preview: <strong className="text-ink">{hoveredDistrict}</strong>
            </span>
            <span title="Sales in the first half of 2026">· {formatKRW(hoveredH1Sales)} (First Half of 2026)</span>
            {hoveredPair && (
              <span className={hoveredPair.sales_gain >= 0 ? 'text-pos font-medium' : 'text-neg font-medium'}>
                ({formatWon(hoveredPair.sales_gain)})
              </span>
            )}
            {hoveredBusyness && (
              <span>
                · {hoveredBusyness.peakDay.label} busiest / {hoveredBusyness.chillDay.label} quietest
              </span>
            )}
          </div>
        ) : (
          <span>Click any district to inspect</span>
        )}
      </figcaption>
    </Card>
  );
};
