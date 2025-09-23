import React from 'react';
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { describe, expect, test, vi } from 'vitest';
import { CrisisBanner } from '../../components/CrisisBanner';

vi.mock('next/image', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => <span {...props} />,
}));

expect.extend(toHaveNoViolations);

describe('CrisisBanner 无障碍', () => {
  test('应提供危机干预标题及求助链接', async () => {
    const { container } = render(<CrisisBanner />);

    expect(
      screen.getByRole('complementary', {
        name: '危机干预资源',
      })
    ).toBeInTheDocument();

    expect(screen.getByRole('heading', { name: /遇到危机/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link').length).toBeGreaterThan(0);

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
