const ticketStore = require('../services/ticketStore');
const userStore = require('../services/userStore');
const { getTicketPriorities } = require('../services/ticketPriorityStore');

function countBy(tickets, field, label = field) {
  const counts = new Map();
  for (const ticket of tickets) {
    const value = ticket[field] ?? 'unknown';
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts].map(([value, count]) => ({ [label]: value, count }));
}

const getDashboardStats = async (req, res) => {
  try {
    let tickets = await ticketStore.listTickets();
    if (req.user.role === 'agent') {
      tickets = tickets.filter(ticket => String(ticket.assignee_id) === String(req.user.user_id));
    } else if (req.user.role === 'customer') {
      tickets = tickets.filter(ticket => String(ticket.creator_id) === String(req.user.user_id));
    }

    const storedPriorities = await getTicketPriorities(tickets.map(ticket => ticket.ticket_id));
    tickets = tickets.map(ticket => ({
      ...ticket,
      priority: storedPriorities.get(String(ticket.ticket_id)) || ticket.priority,
    }));

    const categories = await ticketStore.listCategories();
    const categoriesById = new Map(categories.map(category => [String(category.category_id), category.name]));
    const byCategoryCounts = new Map();
    for (const ticket of tickets) {
      const categoryName = categoriesById.get(String(ticket.category_id)) || 'unknown';
      byCategoryCounts.set(categoryName, (byCategoryCounts.get(categoryName) || 0) + 1);
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const trendCounts = new Map();
    for (const ticket of tickets) {
      const createdAt = new Date(ticket.created_at);
      if (createdAt >= sevenDaysAgo) {
        const date = createdAt.toISOString().slice(0, 10);
        trendCounts.set(date, (trendCounts.get(date) || 0) + 1);
      }
    }

    const agentPerformance = req.user.role === 'admin'
      ? userStore.listUsers()
        .filter(user => user.role === 'agent')
        .map(agent => {
          const assignedTickets = tickets.filter(ticket => String(ticket.assignee_id) === String(agent.user_id));
          return {
            full_name: agent.full_name,
            email: agent.email,
            total_assigned: assignedTickets.length,
            resolved: assignedTickets.filter(ticket => ['resolved', 'closed'].includes(ticket.status)).length,
          };
        })
        .sort((left, right) => right.total_assigned - left.total_assigned)
        .slice(0, 5)
      : [];

    res.json({
      success: true,
      data: {
        quickStats: {
          open_count: tickets.filter(ticket => ticket.status === 'open').length,
          in_progress_count: tickets.filter(ticket => ticket.status === 'in_progress').length,
          resolved_count: tickets.filter(ticket => ticket.status === 'resolved').length,
          closed_count: tickets.filter(ticket => ticket.status === 'closed').length,
          critical_open: tickets.filter(ticket => ticket.priority === 'urgent'
            && !['resolved', 'closed'].includes(ticket.status)).length,
          total: tickets.length,
        },
        byStatus: countBy(tickets, 'status'),
        byPriority: countBy(tickets, 'priority'),
        byCategory: [...byCategoryCounts].map(([category, count]) => ({ category, count })),
        trend7Days: [...trendCounts]
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([date, count]) => ({ date, count })),
        agentPerformance,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, message: 'Không thể tải thống kê ticket.' });
  }
};

module.exports = { getDashboardStats };
