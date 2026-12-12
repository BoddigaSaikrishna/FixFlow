import BarChart from './BarChart.jsx'

function WorkloadChart({ data, isLoading }) {
  const chartData = data.map((item) => ({
    key: item.technicianName,
    count: item.count,
  }))
  return <BarChart color="#8b5cf6" data={chartData} isLoading={isLoading} title="Technician workload" />
}

export default WorkloadChart
