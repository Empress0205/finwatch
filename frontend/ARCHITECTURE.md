# Code Maintainability Guide

## Architecture Overview

FinWatch Insights follows a clean, modular architecture with clear separation of concerns:

```
src/
├── config/          # Application configuration and constants
│   ├── colors.ts    # Centralized color palette
│   └── theme.ts     # Chart and component styling defaults
├── types/           # TypeScript type definitions
│   ├── news.ts      # News-related types
│   ├── dashboard.ts # Dashboard-related types
│   └── index.ts     # Type exports
├── data/            # Mock data and fixtures
│   ├── news.ts      # Mock news articles
│   └── dashboard.ts # Mock dashboard data
├── components/      # React components
│   ├── ui/          # shadcn/ui base components
│   └── finwatch/    # Application-specific components
├── hooks/           # Custom React hooks
├── routes/          # Page components (TanStack Router)
└── lib/             # Utilities and helpers
```

## Key Principles

### 1. **Centralized Configuration**

All magic values are extracted to config files:

```typescript
// ❌ Bad: Hardcoded values
<div style={{ background: 'oklch(0.58 0.22 27)' }} />

// ✅ Good: Using centralized config
import { colors } from '@/config/colors';
<div style={{ background: colors.risk.critical }} />
```

**Benefits:**
- Easy to update themes globally
- Consistent styling across the app
- Type-safe color access

### 2. **Type Safety**

All data structures have explicit types:

```typescript
// newsArticles with full type safety
import { NewsArticle } from '@/types/news';
const articles: NewsArticle[] = [...]

// Type-safe filtering
const filtered = useFilteredItems(articles, activeFilter);
```

**Benefits:**
- Catch errors at compile time
- Better IDE autocomplete
- Self-documenting code

### 3. **Component Composition**

Complex functionality is broken into reusable components:

```typescript
// Reusable components
<StatCard label="..." value="..." subtitle="..." />
<LineChartCard title="..." data={...} />
<FilterPills options={...} active={...} onChange={...} />
<NewsCard article={...} />
```

**Benefits:**
- DRY (Don't Repeat Yourself)
- Easier testing
- Consistent UI patterns
- Simpler to update

### 4. **Data Separation**

Data is separated from components:

```typescript
// Before: Data mixed with component
function Page() {
  const articles = [{ ... }, { ... }];
  return <div>{articles.map(...)}</div>;
}

// After: Data in separate file
import { newsArticles } from '@/data/news';
function Page() {
  return <div>{newsArticles.map(...)}</div>;
}
```

**Benefits:**
- Easy to replace with API calls
- Reusable data across components
- Better testing

### 5. **Custom Hooks**

Common logic extracted to reusable hooks:

```typescript
// Before: Filter logic in component
const filtered = articles.filter(a =>
  active === 'All' ? true : a.level === active
);

// After: Extract to hook
const filtered = useFilteredItems(articles, active);
```

**Benefits:**
- DRY filtering logic
- Memoized for performance
- Type-safe
- Easy to test

## File Structure Best Practices

### Config Files (`src/config/`)

Store all constants and configuration:

```typescript
// colors.ts
export const colors = { risk: { critical: '...' } };
export const getRiskColor = (level) => colors.risk[level];

// theme.ts
export const chartDefaults = { margin: {...} };
```

### Type Files (`src/types/`)

Define interfaces and types:

```typescript
// news.ts - News-specific types
export interface NewsArticle { ... }
export type RiskLevel = 'critical' | 'high' | ...;

// index.ts - Central export point
export type { NewsArticle, RiskLevel } from './news';
```

### Data Files (`src/data/`)

Keep mock data and fixtures:

```typescript
// news.ts
import { colors } from '@/config/colors';
export const newsArticles: NewsArticle[] = [...];
```

### Components (`src/components/`)

- **`ui/`** - Base components from shadcn (don't modify)
- **`finwatch/`** - Application-specific components

Each component should:
- Be single-responsibility
- Have JSDoc comments
- Accept props interface
- Export with named export

```typescript
interface StatCardProps {
  label: string;
  value: React.ReactNode;
  subtitle: string;
}

/**
 * Displays a metric card with label, value, and subtitle
 */
export const StatCard = ({
  label,
  value,
  subtitle,
}: StatCardProps) => {
  // Implementation
};
```

### Hooks (`src/hooks/`)

Custom hooks for reusable logic:

```typescript
export const useFilteredItems = <T extends Filterable>(
  items: T[],
  activeFilter: string,
): T[] => {
  return useMemo(() => {
    if (activeFilter === 'All') return items;
    return items.filter(item => 
      item.level === activeFilter
    );
  }, [items, activeFilter]);
};
```

### Routes (`src/routes/`)

- Import data from `src/data/`
- Import components from `src/components/`
- Keep components small and focused
- Use JSDoc for page documentation

```typescript
/**
 * News Intelligence Feed page
 * Displays articles with filtering and severity badges
 */
function NewsPage() {
  return <AppLayout>{/* ... */}</AppLayout>;
}
```

## Adding New Features

### 1. Add Types First

```typescript
// src/types/feature.ts
export interface Feature {
  id: string;
  name: string;
}
```

### 2. Add Configuration (if needed)

```typescript
// src/config/feature.ts
export const featureDefaults = { ... };
```

### 3. Add Mock Data

```typescript
// src/data/feature.ts
import { Feature } from '@/types/feature';
export const features: Feature[] = [...]
```

### 4. Create Components

```typescript
// src/components/finwatch/FeatureCard.tsx
import { Feature } from '@/types/feature';

interface FeatureCardProps {
  feature: Feature;
}

export const FeatureCard = ({ feature }: FeatureCardProps) => {
  return <div>{feature.name}</div>;
};
```

### 5. Use in Routes

```typescript
// src/routes/features.tsx
import { features } from '@/data/feature';
import { FeatureCard } from '@/components/finwatch/FeatureCard';

function FeaturesPage() {
  return (
    <AppLayout>
      {features.map(feature => (
        <FeatureCard key={feature.id} feature={feature} />
      ))}
    </AppLayout>
  );
}
```

## Performance Optimization

### 1. Memoized Hooks

Use `useMemo` for expensive computations:

```typescript
const filtered = useMemo(() => {
  return items.filter(/* expensive operation */);
}, [items, filter]);
```

### 2. Component Props

Use interfaces to prevent unnecessary re-renders:

```typescript
interface Props {
  data: Item[];
  onSelect: (id: string) => void;
}

export const List = React.memo(({ data, onSelect }: Props) => {
  // Only re-renders if data or onSelect changes
});
```

### 3. Key Props

Always use unique, stable keys in lists:

```typescript
// ❌ Bad: Using index as key
{items.map((item, i) => <Item key={i} {...item} />)}

// ✅ Good: Using unique ID
{items.map(item => <Item key={item.id} {...item} />)}
```

## Testing Strategy

### 1. Component Unit Tests

Test components in isolation:

```typescript
// StatCard.test.tsx
describe('StatCard', () => {
  it('renders label, value, and subtitle', () => {
    render(
      <StatCard
        label="Test Label"
        value="100"
        subtitle="Test"
      />
    );
    expect(screen.getByText('Test Label')).toBeInTheDocument();
  });
});
```

### 2. Hook Tests

Test custom hooks:

```typescript
// useFilteredItems.test.ts
describe('useFilteredItems', () => {
  it('returns all items when filter is All', () => {
    const { result } = renderHook(() =>
      useFilteredItems(mockItems, 'All')
    );
    expect(result.current).toEqual(mockItems);
  });
});
```

### 3. Integration Tests

Test page components:

```typescript
// news.test.tsx
describe('NewsPage', () => {
  it('filters articles by severity', () => {
    render(<Route />);
    fireEvent.click(screen.getByText('Critical'));
    // Assert filtered results
  });
});
```

## Code Quality Checklist

Before committing code:

- [ ] Types are defined for all data
- [ ] Magic values are in config files
- [ ] Components are single-responsibility
- [ ] Props have TypeScript interfaces
- [ ] JSDoc comments on components/functions
- [ ] Code passes linting (`npm run lint`)
- [ ] Code is formatted (`npm run format`)
- [ ] No console errors/warnings
- [ ] Performance: no unnecessary re-renders
- [ ] Accessibility: proper ARIA labels
- [ ] Tests pass (if applicable)

## Common Patterns

### Filtering State

```typescript
const [active, setActive] = useState('All');
const filtered = useFilteredItems(items, active);
```

### Modal State

```typescript
const [isOpen, setIsOpen] = useState(false);
<Modal isOpen={isOpen} onClose={() => setIsOpen(false)}>
  Content
</Modal>
```

### Conditional Styling

```typescript
<div
  className={`px-4 py-2 ${
    isActive ? 'bg-primary text-white' : 'bg-gray-100'
  }`}
>
  Content
</div>
```

## Troubleshooting

### Issue: "Cannot find module '@/types/...'"

**Solution:** Check if type file exists in `src/types/` and is exported from `src/types/index.ts`

### Issue: Style not applying

**Solution:** Check if using correct color from `src/config/colors.ts` instead of hardcoded value

### Issue: Component re-renders unnecessarily

**Solution:** Wrap component with `React.memo` or use `useMemo` for computed values

### Issue: Type errors in route

**Solution:** Import types from `@/types/` and ensure data matches the type interface

## Resources

- [TanStack Router Documentation](https://tanstack.com/router/latest)
- [React Documentation](https://react.dev)
- [TypeScript Documentation](https://www.typescriptlang.org/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com)
