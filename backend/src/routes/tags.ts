import { Router } from 'express';
import { getPool } from '../db/pool';

const router = Router();

/** 系统预置标签池（基于榜单分类明细全量整理） */
const ALL_TAGS = [
  // ===== 题材 =====
  '言情', '现实情感', '悬疑', '惊悚', '科幻', '武侠', '权谋', '玄幻', '奇幻',
  '民间奇闻', '同人', '演义', '脑洞', '真实故事', '电竞', 'ABO', '乡村',
  '恋爱', '末世', '东方仙侠', '古风', '异能',
  // ===== 角色 =====
  '姐弟恋', '白月光', '大女主', '大女', '无女主', '替身', '病娇', '青梅竹马',
  '豪门霸总', '豪门', '女神', '女王', '女婿', '草根', '江湖兄弟',
  '风水道士', '医生', '警察', '律师', '法医', '真假千金', '动物主角',
  '学霸', '校霸', '双男主', '双女主', '萌宝',
  // ===== 情节 =====
  '出轨', '婚姻', '家庭', '校园', '职场', '娱乐圈', '犯罪', '无限流',
  '丧户', '太空歌剧', '赛博朋克', '文明伦理', '时间旅行', '平行时空',
  '人工智能', '幻想爱情', '近未来', '远未来', '游戏', '探险', '艳遇',
  '宫斗宅斗', '西游', '仙侠', '修仙', '金手指', '超能力', '克苏鲁',
  '穿书', '玄学', '友情', '规则怪谈', '江湖', '团宠', '养成', '囤物资',
  'HE', 'BE', '剑道', '女性成长', '女性互助', '原生家庭', '直播',
  '追夫火葬场', '三国', '穿越', '脑洞', '剧情', '逆袭', '重生', '系统',
  '日常', '快穿', '种田', '求生', '先婚后爱', '追妻火葬场', '破镜重圆',
  '复仇', '反转',
  // ===== 情绪 =====
  '甜宠', '虐恋', '先虐后甜', '暗恋', '沙雕', '搞笑', '爽文', '励志',
  '烧脑', '热血', '争霸', '打脸', '救赎', '治愈',
  // ===== 时空 =====
  '古代', '现代都市', '都市', '历史', '未来', '架空', '末日', '民国',
  '异界', '年代',
  // ===== 画风/形式 =====
  '真人', '仿真人', '3D动画', '2D动画', '表情包', '动态解说', '静态解说',
  // ===== 原有杂类 =====
  '情感', '权谋', '商战', '自由', '悬疑', '女频', '奇幻', '战斗',
];

/**
 * GET /api/tags?limit=50&q=关键词  按使用频次返回热门标签
 * 支持 q 参数进行模糊搜索
 * 数据来自 MySQL；DB 不可用时返回空数组 + fallback=true。
 */
router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const q = req.query.q ? String(req.query.q).trim() : '';
    try {
      const pool = getPool();
      let sql = `SELECT t.id, t.name, COUNT(wt.work_id) AS work_count
         FROM tags t
         LEFT JOIN work_tags wt ON wt.tag_id = t.id`;
      const params: any[] = [];
      if (q) {
        sql += ` WHERE t.name LIKE ?`;
        params.push(`%${q}%`);
      }
      sql += ` GROUP BY t.id, t.name ORDER BY work_count DESC LIMIT ?`;
      params.push(limit);
      const [rows] = await pool.query<any[]>(sql, params);
      res.json({ items: rows });
    } catch (dbError) {
      res.json({
        items: [],
        fallback: true,
        message: `数据库不可用：${dbError instanceof Error ? dbError.message : 'database unavailable'}`,
      });
    }
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/tags/seed  将系统预置标签全部写入数据库（已存在的跳过）
 */
router.post('/seed', async (req, res, next) => {
  try {
    const pool = getPool();
    let inserted = 0;
    for (const name of ALL_TAGS) {
      const [result] = await pool.query<any>(
        `INSERT IGNORE INTO tags (name) VALUES (?)`,
        [name],
      );
      if (result.affectedRows > 0) inserted++;
    }
    res.json({ success: true, total: ALL_TAGS.length, inserted });
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/tags/normalize
 * 标签归一化：对每个复合标签（如"都市日常"），找到其中包含的所有标准标签（"都市"、"日常"），
 * 并将拥有该复合标签的作品同时关联到各组成标签，实现精准筛选命中。
 * 对脚本无法拆解的标签可通过 AI 辅助（见响应中的 unresolved 列表）。
 */
router.post('/normalize', async (req, res, next) => {
  try {
    const pool = getPool();

    // 1. 获取数据库所有标签
    const [allTags] = await pool.query<any[]>('SELECT id, name FROM tags');

    // 2. 获取有作品关联的复合标签
    const [compoundTags] = await pool.query<any[]>(
      `SELECT DISTINCT t.id, t.name FROM tags t JOIN work_tags wt ON wt.tag_id = t.id`,
    );

    let totalInserted = 0;
    const resolved: any[] = [];   // 成功拆解
    const unresolved: string[] = []; // 无法拆解，可送 AI 处理

    for (const ct of compoundTags) {
      // 找出所有「是该复合标签子串」的其他标签（长度≥2，不含自身）
      const components = (allTags as any[]).filter(
        t => t.id !== ct.id && t.name.length >= 2 && ct.name.includes(t.name),
      );

      if (components.length === 0) {
        unresolved.push(ct.name);
        continue;
      }

      // 取该复合标签关联的所有作品
      const [works] = await pool.query<any[]>(
        'SELECT work_id FROM work_tags WHERE tag_id = ?',
        [ct.id],
      );

      let inserted = 0;
      for (const comp of components) {
        for (const work of works as any[]) {
          const [result] = await pool.query<any>(
            'INSERT IGNORE INTO work_tags (work_id, tag_id) VALUES (?, ?)',
            [work.work_id, comp.id],
          );
          if (result.affectedRows > 0) inserted++;
        }
      }

      totalInserted += inserted;
      resolved.push({
        compound: ct.name,
        components: components.map((c: any) => c.name),
        works: (works as any[]).length,
        inserted,
      });
    }

    res.json({
      success: true,
      totalInserted,
      resolved,
      unresolved, // 这些标签可以拿去给 AI 进行分类映射
    });
  } catch (e) {
    next(e);
  }
});

export default router;
