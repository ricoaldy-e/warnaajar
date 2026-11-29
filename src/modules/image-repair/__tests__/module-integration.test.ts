import { describe, expect, it } from 'vitest';
import { colorAnalysisSchema, confirmedMappingSchema, semanticAnalysisSchemaFor } from '@/modules/ai-analysis/schemas';
import type { SemanticCategory } from '@/types';
import { recommendPatterns, repairImage, validatePatternConfigs } from '../index';
import { chartFixture, changedIn, RECTS } from './fixtures';

describe('kontrak semantic ke image repair', () => {
  it('meneruskan mapping yang dikonfirmasi, saran AI, dan pilihan guru ke repair dari sumber asli', () => {
    const { image, swatches, categories } = chartFixture();
    const original = new Uint8ClampedArray(image.data);
    const colors = colorAnalysisSchema.parse({ colors: swatches, conflicts: [], threshold: 10 }).colors;
    const semantic = semanticAnalysisSchemaFor(colors).parse({
      visualType: 'bar', dataType: 'categorical', explanation: 'Fixture sintetis', warnings: [],
      categories: categories.map((category) => ({ ...category, order: null,
        ...(category.colorId === 'light' ? { suggestedPattern: 'crosshatch' } : {}) })),
    });
    const mapping = confirmedMappingSchema.parse({ dataType: semantic.dataType, categories: semantic.categories });
    const initial = recommendPatterns(mapping.categories, colors, mapping.dataType).configs;
    expect(initial.find((config) => config.colorId === 'light')?.kind).toBe('crosshatch');
    const custom = [
      { colorId: 'light', kind: 'horizontal', spacingPx: 6 },
      { colorId: 'dark', kind: 'diagonal', spacingPx: 6 },
    ] as const;
    const configs = [...custom];
    expect(validatePatternConfigs(configs, mapping.categories, colors, mapping.dataType).errors).toEqual([]);
    const first = repairImage(image, colors, mapping.categories, mapping.dataType, initial);
    const revised = repairImage(image, colors, mapping.categories, mapping.dataType, configs);
    expect(revised.appliedColorIds).toEqual(['light', 'dark']);
    expect(revised.image.data).not.toEqual(first.image.data);
    expect(image.data).toEqual(original);
    expect(changedIn(image, revised.image, RECTS.excludedLegend)).toBe(0);
    for (const rect of [RECTS.lightArea, RECTS.lightLegend, RECTS.darkArea, RECTS.darkLegend]) {
      expect(changedIn(image, revised.image, rect)).toBeGreaterThan(0);
    }
    expect(validatePatternConfigs([configs[0], { ...configs[1], kind: 'horizontal' }], mapping.categories, colors, mapping.dataType).errors).not.toEqual([]);
  });

  it.each([4, 5])('%i kategori: batas mapping dan engine konsisten', (count) => {
    const { image, swatches } = chartFixture();
    const extra = [{ id: 'extra1', hex: '#E41A1C' }, { id: 'extra2', hex: '#377EB8' }, { id: 'extra3', hex: '#984EA3' }];
    const colors = [...swatches, ...extra];
    const categories: SemanticCategory[] = ['light', 'dark', ...extra.map((color) => color.id)].slice(0, count)
      .map((colorId) => ({ colorId, label: colorId, included: true, order: null }));
    const semantic = semanticAnalysisSchemaFor(colors).parse({ visualType: 'bar', dataType: 'categorical', categories, explanation: 'Fixture', warnings: [] });
    expect(confirmedMappingSchema.safeParse({ dataType: semantic.dataType, categories: semantic.categories }).success).toBe(count === 4);
    const { configs } = recommendPatterns(semantic.categories, colors, semantic.dataType);
    if (count === 4) expect(new Set(configs.map((config) => config.kind)).size).toBe(4);
    else {
      expect(configs).toEqual([]);
      const result = repairImage(image, colors, semantic.categories, semantic.dataType, []);
      expect(result.appliedColorIds).toEqual([]);
      expect(result.image.data).toEqual(image.data);
    }
  });

  it('mapping ordinal tervalidasi diterjemahkan menjadi kerapatan menurun', () => {
    const { image, swatches, categories } = chartFixture();
    const mapping = confirmedMappingSchema.parse({ dataType: 'ordinal', categories });
    const configs = recommendPatterns(mapping.categories, swatches, mapping.dataType).configs;
    expect(configs[0].spacingPx).toBeGreaterThan(configs[1].spacingPx);
    const result = repairImage(image, swatches, mapping.categories, mapping.dataType, configs);
    expect(result.appliedColorIds).toEqual(['light', 'dark']);
    const custom = configs.map((config, index) => ({ ...config, kind: 'dots' as const, spacingPx: index === 0 ? 12 : 6 }));
    expect(validatePatternConfigs(custom, mapping.categories, swatches, mapping.dataType).errors).toEqual([]);
    expect(repairImage(image, swatches, mapping.categories, mapping.dataType, custom).appliedColorIds).toEqual(['light', 'dark']);
  });
});
