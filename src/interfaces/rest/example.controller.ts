import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CreateExampleCommand } from '@application/commands/create-example.command';
import { GetExampleQuery } from '@application/queries/get-example.query';

/**
 * Example REST controller. Replace with your domain endpoints.
 */
@Controller('example')
export class ExampleController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  async create(@Body() body: { name: string; data: Record<string, unknown> }) {
    return this.commandBus.execute(new CreateExampleCommand(body.name, body.data));
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.queryBus.execute(new GetExampleQuery(id));
  }
}
