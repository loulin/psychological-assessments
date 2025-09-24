import resources from '../app/(assessment)/crisis-resources.json';

type CrisisResource = (typeof resources)[number];

const isTelLink = (url: string) => url.startsWith('tel:');

export function CrisisBanner() {
  return (
    <aside className="banner" aria-label="危机干预资源">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-amber-400"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-amber-100 mb-2">遇到危机？请立即寻求帮助</h2>
          <p className="text-sm text-slate-200 mb-4 leading-relaxed">
            如果您或身边的人出现自伤或伤人风险，请优先联系紧急服务。
          </p>
          <div className="space-y-3">
            {resources.map((resource: CrisisResource) => (
              <div key={resource.name} className="bg-slate-800/50 rounded-lg p-3">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="badge text-xs" aria-label={`资源类型：${resource.label}`}>
                        {resource.label}
                      </span>
                      <h3 className="font-medium text-white">{resource.name}</h3>
                    </div>
                    <p className="text-xs text-slate-300 mb-2" aria-label="资源说明">
                      {resource.description}
                    </p>
                    <p className="text-xs text-slate-400" aria-label="服务时间">
                      服务时间：{resource.availability}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {resource.phone && (
                    <a
                      href={`tel:${resource.phone.replace(/[^\d]/g, '')}`}
                      className="button-primary text-sm py-2 px-4 min-h-0"
                      aria-label={`拨打${resource.name}热线 ${resource.phone}`}
                    >
                      📞 {resource.phone}
                    </a>
                  )}
                  {resource.url && !isTelLink(resource.url) && (
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button-secondary text-sm py-2 px-4 min-h-0"
                      aria-label={`访问${resource.name}网站`}
                    >
                      🌐 访问网站
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
