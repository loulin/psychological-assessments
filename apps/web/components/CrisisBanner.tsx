'use client';

import resources from '../app/(assessment)/crisis-resources.json';
import styles from './CrisisBanner.module.css';

type CrisisResource = (typeof resources)[number];

const isTelLink = (url: string) => url.startsWith('tel:');

export function CrisisBanner() {
  return (
    <aside className={styles.crisisBanner} aria-label="危机干预资源">
      <header className={styles.header}>
        <div className={styles.icon}>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-white"
          >
            <path d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
        </div>
        <div className={styles.content}>
          <h2 className={styles.title}>遇到危机？请立即寻求帮助</h2>
          <p className={styles.description}>
            如果您或身边的人出现自伤或伤他人风险，请优先联系紧急服务。
          </p>
        </div>
      </header>

      <div className="space-y-3">
        {resources.map((resource: CrisisResource) => {
          // 检查是否是紧急情况资源
          const isEmergency = resource.name.includes('110') || resource.name.includes('急');

          if (isEmergency) {
            return (
              <div key={resource.name} className={styles.emergencyCard}>
                <div className={styles.emergencyIcon}>
                  紧急
                </div>
                <div className={styles.emergencyContent}>
                  <h3 className={styles.emergencyTitle}>{resource.name}</h3>
                  <p className={styles.emergencySubtitle}>{resource.description}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={resource.name} className={styles.resourceCard}>
              <header className={styles.resourceHeader}>
                <span
                  className={styles.badge}
                  aria-label={`资源类型：${resource.label}`}
                >
                  {resource.label}
                </span>
                <h3 className={styles.resourceName}>{resource.name}</h3>
              </header>

              <p className={styles.resourceDescription} aria-label="资源说明">
                {resource.description}
              </p>

              <p className={styles.resourceHours} aria-label="服务时间">
                服务时间：{resource.availability}
              </p>

              <div className={styles.contactButtons}>
                {resource.phone && (
                  <a
                    href={`tel:${resource.phone.replace(/[^\d]/g, '')}`}
                    className={`${styles.contactButton} ${styles.phone}`}
                    aria-label={`拨打${resource.name}热线 ${resource.phone}`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    {resource.phone}
                  </a>
                )}
                {resource.url && !isTelLink(resource.url) && (
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${styles.contactButton} ${styles.web}`}
                    aria-label={`访问${resource.name}网站`}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10"/>
                      <path d="M2 12h20"/>
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                    </svg>
                    访问网站
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
