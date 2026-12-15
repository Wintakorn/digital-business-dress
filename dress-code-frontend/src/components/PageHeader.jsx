export default function PageHeader({ title, description, icon: Icon, action, eyebrow = 'ระบบดูแลนักศึกษา' }) {
  return (
    <header className="page-header">
      {Icon && (
        <span className="page-header-icon" aria-hidden="true">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="page-header-eyebrow">{eyebrow}</p>
        <h1 className="page-header-title">{title}</h1>
        {description && <p className="page-header-description">{description}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  );
}
