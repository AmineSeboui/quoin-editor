import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { coreBlocks } from '../../blocks/core';
import { paragraph } from '../../blocks/test-support/test-canvas';
import { BlockCanvas } from '../../canvas/BlockCanvas';
import { pageExtension } from './page-extension';

const canvas = () => (
  <BlockCanvas blocks={[paragraph('a', 'One')]} onChange={() => {}} blockTypes={coreBlocks} extensions={[pageExtension()]} />
);

function styledRoots(container: Element): Element[] {
  const style = container.querySelector('.quoin-editor > style')!.textContent!;
  return [...document.querySelectorAll(style.slice(0, style.indexOf('{')))];
}

describe('a canvas in pages drawn on the server', () => {
  it('is drawn the same for every request', () => {
    expect(renderToString(canvas())).toBe(renderToString(canvas()));
  });

  it('is styled for the canvas the browser marks when it hydrates', () => {
    renderToString(canvas());
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(canvas());
    const onRecoverableError = vi.fn();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => void hydrateRoot(container, canvas(), { onRecoverableError }));
    expect(styledRoots(container)).toEqual([container.querySelector('.quoin-editor')]);
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    container.remove();
  });
});
