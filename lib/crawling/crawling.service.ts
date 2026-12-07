import axios from 'axios';
import * as cheerio from 'cheerio';
import { CreateMenuDto } from '@/types/menu';
import { MealType } from '@/types/menu';

export class CrawlingService {
  async getPossibleDates(): Promise<string[]> {
    const url = 'https://menu.payco.com/mrc/818490';
    const { data } = await axios.get(url);
    const $ = cheerio.load(data);

    const dates: string[] = [];
    $('.option.btnSelSvcYmd').each((_, element) => {
      const date = $(element).text().trim();
      dates.push(date);
    });

    return dates;
  }

  async getMenus(date: string): Promise<CreateMenuDto[]> {
    const { data } = await axios.get(
      `https://menu.payco.com/service/shopMenu/menuList.nhn?shopMenuCfgSeq=29&serviceYmd=${date.replaceAll('-', '')}`,
    );
    const $ = cheerio.load(data);
    const menus: CreateMenuDto[] = [];

    $('.list_menu .item_menu').each((_, element) => {
      const name = $(element).find('.menu_title').text().trim();
      const descriptionHtml =
        $(element).find('.menu_desc').html()?.trim() || '';

      // .menu_desc 는 "반찬<br>소개문구" 구조 — <br>을 ", "로 바꿔 전부 저장 (빈 줄은 제외)
      const description = descriptionHtml
        .replaceAll(/&amp;/g, '&')
        .split(/<br\s*\/?>/)
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(', ');
      const caloriesText = $(element).find('.menu_cal').text().trim();
      const calories = parseInt(caloriesText.replace(/[^0-9]/g, ''), 10) || 0;

      const category = $(element).find('.menu_category').text().trim();
      const imageUrl =
        $(element)
          .find('.menu_img_box img')
          .attr('src')
          ?.replace('http:', 'https:') || null;

      // MealType 결정
      let mealType: MealType;
      if (category.includes('중식')) {
        mealType = MealType.LUNCH;
      } else if (category.includes('석식')) {
        mealType = MealType.DINNER;
      } else {
        mealType = MealType.LUNCH; // 기본값
      }

      // 도시락 여부 확인
      const isLunchBox = category.includes('도시락');

      // Menu 객체 생성
      const menu: CreateMenuDto = {
        name,
        description: isLunchBox ? '' : description,
        calories,
        mealType,
        imageUrl,
        isLunchBox,
        date: new Date(date),
      };

      menus.push(menu);
    });

    return menus;
  }
}

