const path = require('node:path');

module.exports = {
  plugins: {
    // Panda 按 cwd 解析路径，使用绝对路径后可以从任意目录启动
    '@pandacss/dev/postcss': { configPath: path.join(__dirname, 'panda.config.ts'), cwd: __dirname },
  },
};
