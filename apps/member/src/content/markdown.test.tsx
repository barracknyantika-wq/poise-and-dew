import { render, screen } from '@testing-library/react';
import privacy from './legal/privacy.md?raw';
import terms from './legal/terms.md?raw';
import { renderMarkdown } from './markdown';

describe('renderMarkdown (legal pages)', () => {
  it('renders headings, paragraphs, lists and bold as elements', () => {
    render(
      <div>
        {renderMarkdown('# Title\n\nSome **bold** text\non two lines.\n\n## Part\n\n- one\n- two')}
      </div>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Part' })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getByText(/text on two lines\./)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['one', 'two']);
  });

  it('never turns text into HTML', () => {
    const { container } = render(<div>{renderMarkdown('<img src=x onerror=alert(1)>')}</div>);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img');
  });

  it.each([
    ['terms', terms, 'Terms of Use'],
    ['privacy', privacy, 'Privacy Policy'],
  ])(
    'the %s placeholder says it is a draft and carries placeholder markers',
    (_, source, title) => {
      render(<div>{renderMarkdown(source)}</div>);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getByText('Draft, final text coming.')).toBeInTheDocument();
      expect(source).toContain('[PLACEHOLDER]');
    },
  );
});
