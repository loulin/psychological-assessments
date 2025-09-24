// 初始化单节点副本集，支持 Prisma 事务要求
const config = {
  _id: 'rs0',
  members: [{ _id: 0, host: 'mongo:27017' }],
};

function initiateReplicaSet() {
  try {
    const status = rs.status();
    if (status.ok === 1) {
      print('Replica set already initialized, status:', tojson(status));
      return;
    }
    if (status.codeName === 'NotYetInitialized') {
      rs.initiate(config);
      print('Replica set rs0 initiated (post-status check)');
      return;
    }
    print('Replica set status returned unexpected payload:', tojson(status));
  } catch (error) {
    if (error.codeName === 'NotYetInitialized') {
      rs.initiate(config);
      print('Replica set rs0 initiated');
    } else {
      print('Replica init error:', error);
    }
  }
}

initiateReplicaSet();
