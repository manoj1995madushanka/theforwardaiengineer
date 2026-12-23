import { DefaultNamingStrategy, type NamingStrategyInterface } from 'typeorm';
const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
export class SnakeNaming extends DefaultNamingStrategy implements NamingStrategyInterface {
  columnName(prop: string, custom: string, prefixes: string[]) {
    return snake(prefixes.concat(custom || prop).join('_'));
  }
}
