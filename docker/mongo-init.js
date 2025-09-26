// 初始化单节点副本集，支持 Prisma 事务要求
function resolveSelfHost() {
  try {
    const cmdLine = db.serverCmdLineOpts();
    const port = cmdLine.parsed?.net?.port ?? 27017;

    const configuredHost = (process.env.MONGO_INIT_REPLICA_HOST || '').trim();
    if (configuredHost.length > 0) {
      return configuredHost.includes(':')
        ? configuredHost
        : `${configuredHost}:${port}`;
    }

    const serviceHost = (process.env.MONGO_INIT_SERVICE_NAME || '').trim() || 'mongo';
    return `${serviceHost}:${port}`;
  } catch (error) {
    print('无法读取实例主机信息，使用默认 host', stringify(error));
    return 'mongo:27017';
  }
}

function stringify(value) {
  try {
    return JSON.stringify(value);
  } catch (error) {
    return String(value);
  }
}

const selfHost = resolveSelfHost();
const config = {
  _id: 'rs0',
  members: [{ _id: 0, host: selfHost }],
};

function initiateReplicaSet() {
  try {
    const status = rs.status();
    if (status?.ok === 1) {
      print('Replica set already initialized, status:', stringify(status));
      return;
    }
    if (status?.codeName === 'NotYetInitialized') {
      rs.initiate(config);
      print(`Replica set rs0 initiated (post-status check) with host ${selfHost}`);
      return;
    }
    print('Replica set status returned unexpected payload:', stringify(status));
  } catch (error) {
    if (error?.codeName === 'NotYetInitialized') {
      try {
        rs.initiate(config);
        print(`Replica set rs0 initiated with host ${selfHost}`);
      } catch (initError) {
        print('Replica init error during initiate:', stringify(initError));
      }
    } else {
      print('Replica init error:', stringify(error));
    }
  }
}

initiateReplicaSet();
