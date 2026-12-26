import { it, expect } from 'vitest'
import { selectionError, type Formats } from './client'

const catalog = { extensions: ['.py', '.zip'], filenames: {}, max_source_bytes: 524288, max_bytes: 20971520 } as Formats
it('区分上传限制与单份源码处理限制，精确到字节', () => {
  const check = (size: number, name: string) => selectionError([new File([new Uint8Array(size)], name)], catalog)
  expect(check(524288, 'ok.py')).toBeUndefined()
  expect(check(524289, 'large.py')).toMatch(/512 KB/)
  expect(check(524289, 'project.zip')).toBeUndefined()
})
