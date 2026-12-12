import BarChart from './BarChart.jsx'

function CategoryChart({ data, isLoading }) {
  return <BarChart color="#0ea5e9" data={data} isLoading={isLoading} title="Issues by category" />
}

export default CategoryChart
