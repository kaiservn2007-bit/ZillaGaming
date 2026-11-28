const ticketStore = require('../services/ticketStore');

const getCategories = async (req, res) => {
  try {
    const data = await ticketStore.listCategories();
    res.json({ success: true, data });
  } catch (err) {
    console.error('getCategories error:', err);
    res.status(500).json({ success: false, message: 'Không thể tải danh mục ticket.' });
  }
};

module.exports = { getCategories };
