import { fireEvent, render, screen, within } from '@testing-library/react';
import { HAIR_PATTERN_OPTIONS } from '../../survey/content';
import { ImageChoiceGroup } from './ImageChoiceGroup';

// As if hair/3b.jpg had been added; every other file is still missing.
vi.mock('../../assets/survey/manifest', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../assets/survey/manifest')>();
  return {
    ...actual,
    surveyImage: (kind: string, id: string) =>
      kind === 'hair' && id === '3b' ? '/assets/3b-test.jpg' : null,
  };
});

describe('ImageChoiceGroup (task 1.14)', () => {
  it('shows a present picture lazily, the code tile for the rest, and reports the choice', () => {
    const onSelect = vi.fn();
    render(
      <ImageChoiceGroup
        kind="hair"
        label="Hair Pattern"
        options={HAIR_PATTERN_OPTIONS}
        value={null}
        onSelect={onSelect}
      />,
    );
    const threeB = screen.getByRole('radio', { name: /3B/ });
    const img = threeB.querySelector('img');
    expect(img).toHaveAttribute('src', '/assets/3b-test.jpg');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('alt', '');
    expect(within(threeB).queryByTestId('image-fallback')).toBeNull();
    expect(screen.getAllByTestId('image-fallback')).toHaveLength(11);
    fireEvent.click(threeB);
    expect(onSelect).toHaveBeenCalledWith('3b');
  });
});
