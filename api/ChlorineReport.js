const sql = require('mssql');

const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '12345',
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_NAME || 'Minburi_Chlorine',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true,
    instanceName: 'SQLEXPRESS'
  }
};

function formatNumber(val) {
  if (typeof val !== 'number' || isNaN(val)) return '';
  if (Number.isInteger(val)) return val.toString();
  return val.toFixed(3).replace(/\.?0+$/, '');
}

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { date, type } = req.query;
  if (!date || !type) {
    return res.status(400).json({ error: 'Missing parameters' });
  }

  try {
    const pool = await sql.connect(config);
    const d = new Date(date);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;

    let query = '';
    if (type === 'daily') {
      const day = d.getDate();
      query = `
        SELECT Time_Stamp, BeforeChlorine, AfterChlorine, Difference, Remarks
        FROM Chlorine_Data 
        WHERE YEAR(Date_Time) = ${year} 
          AND MONTH(Date_Time) = ${month} 
          AND DAY(Date_Time) = ${day}
        ORDER BY Time_Stamp
      `;
    } else if (type === 'monthly') {
      query = `
        SELECT DAY(Date_Time) as Day_Data, BeforeChlorine, AfterChlorine, Difference, Remarks
        FROM Chlorine_Data 
        WHERE YEAR(Date_Time) = ${year} AND MONTH(Date_Time) = ${month}
        ORDER BY DAY(Date_Time)
      `;
    } else if (type === 'yearly') {
      query = `
        SELECT MONTH(Date_Time) as Month_Data, BeforeChlorine, AfterChlorine, Difference, Remarks
        FROM Chlorine_Data 
        WHERE YEAR(Date_Time) = ${year}
        ORDER BY MONTH(Date_Time)
      `;
    }

    const result = await pool.request().query(query);
    const data = result.recordset.map(row => ({
      ...row,
      BeforeChlorine: formatNumber(row.BeforeChlorine),
      AfterChlorine: formatNumber(row.AfterChlorine),
      Difference: formatNumber(row.Difference)
    }));

    res.json(data);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Database connection failed' });
  }
}