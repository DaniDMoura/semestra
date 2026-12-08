import React, { useContext } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MotionConfigContext } from 'motion/react';
import { MotionProvider } from './MotionProvider';

function MotionConfigInspector() {
  const config = useContext(MotionConfigContext);
  return <span data-testid="reduced-motion">{config.reducedMotion ?? 'unset'}</span>;
}

describe('MotionProvider', () => {
  it('configura MotionConfig global com reducedMotion="user"', () => {
    render(
      <MotionProvider>
        <MotionConfigInspector />
      </MotionProvider>,
    );

    expect(screen.getByTestId('reduced-motion')).toHaveTextContent('user');
  });
});
