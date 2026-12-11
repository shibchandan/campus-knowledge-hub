import React from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line
} from "recharts";

const COLORS = ["#2563eb", "#16a34a", "#d97706", "#0284c7", "#525252", "#dc2626"];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="custom-tooltip" style={{
        background: "var(--glass-bg)",
        border: "1px solid var(--glass-border-strong)",
        padding: "10px 12px",
        borderRadius: "8px",
        color: "var(--glass-text-primary)",
        fontSize: "0.8125rem",
        boxShadow: "var(--glass-shadow-md)",
        zIndex: 1000
      }}>
        <p className="label" style={{ fontWeight: 600, marginBottom: "4px" }}>{label || payload[0].name}</p>
        {payload.map((entry, index) => (
          <p key={`item-${index}`} style={{ color: entry.color || entry.fill, margin: 0, fontVariantNumeric: "tabular-nums" }}>
            {`${entry.name}: ${entry.value}`}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export const CustomPieChart = React.memo(function CustomPieChart({ data, dataKey = "value", nameKey = "name", height = 300 }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-muted)" }}>
        No data available
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={80}
            paddingAngle={5}
            dataKey={dataKey}
            nameKey={nameKey}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: "0.85rem", color: "var(--color-text-secondary)" }}/>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
});

export const CustomBarChart = React.memo(function CustomBarChart({ data, xAxisKey = "name", bars = [], height = 300 }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-muted)" }}>
        No data available
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #334155)" vertical={false} />
          <XAxis dataKey={xAxisKey} stroke="var(--color-text-muted, #94a3b8)" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis stroke="var(--color-text-muted, #94a3b8)" fontSize={12} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--color-bg-tertiary, #0f172a)", opacity: 0.4 }} />
          <Legend wrapperStyle={{ fontSize: "0.85rem" }} />
          {bars.map((bar, index) => (
            <Bar key={bar.dataKey} dataKey={bar.dataKey} name={bar.name || bar.dataKey} fill={bar.color || COLORS[index % COLORS.length]} radius={[4, 4, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
});

export const CustomLineChart = React.memo(function CustomLineChart({ data, xAxisKey = "name", lines = [], height = 300 }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-muted)" }}>
        No data available
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #334155)" vertical={false} />
          <XAxis dataKey={xAxisKey} stroke="var(--color-text-muted, #94a3b8)" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis stroke="var(--color-text-muted, #94a3b8)" fontSize={12} tickLine={false} axisLine={false} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize: "0.85rem" }} />
          {lines.map((line, index) => (
            <Line
              key={line.dataKey}
              type="monotone"
              dataKey={line.dataKey}
              name={line.name || line.dataKey}
              stroke={line.color || COLORS[index % COLORS.length]}
              strokeWidth={3}
              activeDot={{ r: 6 }}
              dot={{ r: 3, strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
});

export const ChartCard = React.memo(function ChartCard({ title, subtitle, children, icon }) {
  return (
    <div className="section-card" style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: "380px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
        {icon && (
          <div style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            background: "var(--glass-bg-hover)",
            border: "1px solid var(--glass-border)",
            color: "var(--glass-text-secondary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
            {icon}
          </div>
        )}
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "var(--glass-text-primary)" }}>
            {title}
          </h3>
          {subtitle && (
            <p style={{ margin: "4px 0 0 0", fontSize: "0.8125rem", color: "var(--glass-text-muted)" }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      <div style={{ flex: 1, position: "relative" }}>
        {children}
      </div>
    </div>
  );
});
