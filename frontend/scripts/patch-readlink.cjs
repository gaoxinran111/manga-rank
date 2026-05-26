const fs = require('fs');

function normalizeReadlinkError(error) {
  if (error && error.code === 'EISDIR' && error.syscall === 'readlink') {
    error.code = 'EINVAL';
    error.message = error.message.replace(/^EISDIR/, 'EINVAL');
  }
  return error;
}

const readlink = fs.readlink.bind(fs);
const readlinkSync = fs.readlinkSync.bind(fs);

fs.readlink = function patchedReadlink(path, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = undefined;
  }

  return readlink(path, options, (error, result) => {
    callback(normalizeReadlinkError(error), result);
  });
};

fs.readlinkSync = function patchedReadlinkSync(path, options) {
  try {
    return readlinkSync(path, options);
  } catch (error) {
    throw normalizeReadlinkError(error);
  }
};

if (fs.promises?.readlink) {
  const promisesReadlink = fs.promises.readlink.bind(fs.promises);

  fs.promises.readlink = async function patchedPromisesReadlink(path, options) {
    try {
      return await promisesReadlink(path, options);
    } catch (error) {
      throw normalizeReadlinkError(error);
    }
  };
}
