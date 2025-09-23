import resources from '../app/(assessment)/crisis-resources.json';

type CrisisResource = (typeof resources)[number];

const isTelLink = (url: string) => url.startsWith('tel:');

export function CrisisBanner() {
  return (
    <aside className="banner" aria-label="危机干预资源">
      <h2>
        <span aria-hidden="true">🛟</span>
        遇到危机？请立即寻求帮助
      </h2>
      <p className="text-sm text-slate-200">
        如果您或身边的人出现自伤或伤人风险，请优先联系紧急服务。
      </p>
      <ul>
        {resources.map((resource: CrisisResource) => (
          <li key={resource.name}>
            <span className="badge" aria-label={`资源类型：${resource.label}`}>
              {resource.label}
            </span>{' '}
            <strong>{resource.name}</strong>
            {resource.phone ? (
              <a
                href={`tel:${resource.phone.replace(/[^\d]/g, '')}`}
                className="ml-2"
                aria-label={`拨打${resource.name}`}
              >
                {resource.phone}
              </a>
            ) : null}
            {resource.url && !isTelLink(resource.url) ? (
              <a href={resource.url} target="_blank" rel="noopener noreferrer" className="ml-2">
                访问
              </a>
            ) : null}
            <div className="text-xs text-slate-300" aria-label="资源说明">
              {resource.description}
            </div>
            <div className="text-xs text-slate-400" aria-label="服务时间">
              服务时间：{resource.availability}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
