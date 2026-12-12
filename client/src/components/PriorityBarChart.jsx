import BarChart from './BarChart.jsx'

function PriorityBarChart({ data, isLoading }) {
  return <BarChart color="#f97316" data={data} isLoading={isLoading} title="Issues by priority" />
}

export default PriorityBarChart
