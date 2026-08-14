import { Router, Route, Set } from '@redwoodjs/router'
import ConsoleLayout from 'src/layouts/ConsoleLayout'

const Routes = () => {
  return (
    <Router>
      <Set wrap={ConsoleLayout}>
        <Route path="/" page={StudioPage} name="home" />
        <Route path="/golem" page={GolemPage} name="golem" />
        <Route path="/document" page={DocumentPage} name="document" />
        <Route path="/tools" page={ToolsPage} name="tools" />
      </Set>
      <Route notfound page={NotFoundPage} />
    </Router>
  )
}

export default Routes
