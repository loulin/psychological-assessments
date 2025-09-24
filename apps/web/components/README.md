# 组件样式架构

## 📁 样式文件组织

### 全局样式 (`app/globals.css`)
- **CSS变量定义**: 颜色、间距、阴影等设计系统基础变量
- **基础重置样式**: HTML元素的默认样式重置
- **工具类**: 布局、间距、字体等通用工具类
- **无障碍样式**: 高对比度、减少动画等辅助功能样式

### 组件样式模块

#### `ui.module.css` - 共享UI组件样式
包含常用的UI组件样式，可以在多个组件中复用：
- `.card` - 卡片组件
- `.badge` - 标记组件
- `.buttonPrimary` / `.buttonSecondary` - 按钮系统
- `.input` / `.select` / `.textarea` - 表单元素

#### `CrisisBanner.module.css` - 危机资源横幅专用样式
- `.crisisBanner` - 主容器
- `.resourceCard` - 资源卡片
- `.contactButton` - 联系按钮
- `.emergencyCard` - 紧急情况卡片

## 🎯 使用方式

### 1. 使用共享UI样式
```tsx
import uiStyles from './ui.module.css';

function MyComponent() {
  return (
    <div className={uiStyles.card}>
      <button className={uiStyles.buttonPrimary}>
        点击按钮
      </button>
    </div>
  );
}
```

### 2. 组合样式类
```tsx
import uiStyles from './ui.module.css';

function MyComponent() {
  return (
    <button className={`${uiStyles.buttonPrimary} flex-1`}>
      全宽按钮
    </button>
  );
}
```

### 3. 创建组件专用样式
为具有复杂样式的组件创建专门的CSS Module文件：

```css
/* MyComponent.module.css */
.container {
  /* 组件特定样式 */
}

.specialButton {
  /* 继承基础按钮样式并扩展 */
  composes: buttonPrimary from './ui.module.css';
  /* 额外样式 */
}
```

## 🌈 设计系统

### 颜色方案
- **主色调**: 青草绿系列 (`--primary-color`, `--primary-light`, `--primary-dark`)
- **背景色**: 浅绿到白色渐变 (`--background-primary`, `--background-secondary`)
- **文字色**: 深色系统 (`--text-primary`, `--text-secondary`, `--text-muted`)

### 间距系统
- `--spacing-xs` (0.25rem) 到 `--spacing-2xl` (3rem)
- 统一的间距比例，确保视觉一致性

### 圆角系统
- `--border-radius-sm` (12px) 到 `--border-radius-xl` (24px)
- 适配移动端触摸的友好圆角

## ✨ 优势

1. **模块化**: 样式按组件划分，易于维护
2. **可复用**: 共享的UI样式减少重复代码
3. **作用域隔离**: CSS Module防止样式冲突
4. **性能优化**: 只加载需要的样式
5. **类型安全**: TypeScript支持CSS Module类名检查

## 🔧 维护指南

1. **添加新组件**: 评估是否需要专门的CSS Module，或可以使用共享样式
2. **修改样式**: 优先考虑修改设计系统变量，而不是硬编码值
3. **删除样式**: 使用工具检查未使用的CSS类，定期清理
4. **移动端适配**: 所有样式都应考虑移动端体验

## 📱 响应式设计

所有组件样式都包含移动端适配：
- 触摸友好的最小尺寸 (`--touch-target-min: 44px`)
- 响应式断点 (`@media (max-width: 640px)`)
- 灵活的布局系统 (Flexbox/Grid)