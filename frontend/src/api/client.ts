import { blacklistApi } from './blacklist'
import { candidateApi } from './candidate'
import { jobsApi } from './jobs'
import { pipelineApi } from './pipeline'
import { skillsApi } from './skills'

export const api = {
  ...jobsApi,
  ...pipelineApi,
  ...candidateApi,
  ...skillsApi,
  ...blacklistApi,
}

export { blacklistApi, candidateApi, jobsApi, pipelineApi, skillsApi }
