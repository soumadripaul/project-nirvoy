import { FiBarChart2 } from 'react-icons/fi'
import { categories } from '../../constants/categories'

function CategoryAnalytics({ counts = {} }) {
  const maximum = Math.max(1, ...Object.values(counts))

  return (
    <section className="panel analytics">
      <div className="panel-head">
        <div><p className="kicker">CATEGORY ANALYTICS</p><h2>What students are reporting</h2></div>
        <FiBarChart2 />
      </div>
      <div className="bars">
        {categories.map((category) => {
          const value = counts[category.name] || 0
          const width = value ? Math.max(12, (value / maximum) * 100) : 0
          return (
            <div className="bar-row" key={category.name}>
              <span className="category-symbol" style={{ background: `${category.color}18`, color: category.color }}>{category.icon}</span>
              <div>
                <div className="bar-meta"><span>{category.name}</span><b>{value}</b></div>
                <div className="bar-track"><i style={{ width: `${width}%`, background: category.color }} /></div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default CategoryAnalytics
